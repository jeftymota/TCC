import React, { useMemo } from 'react';
import { db } from '../lib/storage';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Activity, Clock, Trophy } from 'lucide-react';

const Analytics: React.FC = () => {
  const logs = db.getLogs();
  const segments = db.getSegments();

  const stats = useMemo(() => {
    const totalTime = logs.reduce((acc, log) => acc + log.timeSpentSeconds, 0);
    const avgGrade = logs.length ? (logs.reduce((acc, log) => acc + log.grade, 0) / logs.length).toFixed(1) : '0.0';
    
    // Last 7 days activity
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d.toISOString().split('T')[0];
    });

    const activityData = last7Days.map(date => ({
      date: new Date(date).toLocaleDateString('pt-BR', { weekday: 'short' }),
      reviews: logs.filter(l => l.reviewedAt.startsWith(date)).length
    }));

    return { totalTime, avgGrade, activityData };
  }, [logs]);

  return (
    <div className="p-8 max-w-7xl mx-auto h-full overflow-y-auto">
      <h1 className="text-3xl font-bold text-slate-900 mb-8">Seu Progresso</h1>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center">
          <div className="p-3 bg-blue-100 text-blue-600 rounded-lg mr-4">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Sessões Concluídas</p>
            <p className="text-2xl font-bold text-slate-800">{logs.length}</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center">
          <div className="p-3 bg-purple-100 text-purple-600 rounded-lg mr-4">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Tempo Estudado</p>
            <p className="text-2xl font-bold text-slate-800">{Math.round(stats.totalTime / 60)} <span className="text-sm font-normal text-slate-400">min</span></p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center">
          <div className="p-3 bg-green-100 text-green-600 rounded-lg mr-4">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Nota Média (Retenção)</p>
            <p className="text-2xl font-bold text-slate-800">{stats.avgGrade} <span className="text-sm font-normal text-slate-400">/ 5.0</span></p>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm mb-6">
        <h3 className="text-lg font-bold text-slate-800 mb-6">Atividade (Últimos 7 Dias)</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.activityData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tick={{fontSize: 12, fill: '#64748b'}} axisLine={false} tickLine={false} />
              <YAxis tick={{fontSize: 12, fill: '#64748b'}} axisLine={false} tickLine={false} />
              <Tooltip cursor={{fill: '#f1f5f9'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
              <Bar dataKey="reviews" fill="#4f46e5" radius={[4, 4, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default Analytics;