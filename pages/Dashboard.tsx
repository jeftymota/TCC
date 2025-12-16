import React, { useMemo, useState } from 'react';
import { db } from '../lib/storage';
import { StudySegment } from '../types';
import { 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Calendar as CalendarIcon, 
  ArrowRight, 
  X,
  BarChart3,
  BookOpen,
  AlertCircle,
  Target,
  RefreshCw,
  BrainCircuit,
  ListFilter
} from 'lucide-react';

interface DashboardProps {
  onStartSession: (segmentId: string) => void;
}

type TaskType = 'review' | 'new_study' | 'done_for_now';
type Urgency = 'on_time' | 'late' | 'very_late' | 'future';

const Dashboard: React.FC<DashboardProps> = ({ onStartSession }) => {
  const allSegments = db.getSegments();
  const files = db.getFiles();
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isFullScheduleOpen, setIsFullScheduleOpen] = useState(false);

  // --- Helper Functions ---

  const getFile = (fileId: string) => files.find(f => f.id === fileId);
  const getFileTitle = (fileId: string) => getFile(fileId)?.title || 'Arquivo Desconhecido';
  const getFileSubject = (fileId: string) => getFile(fileId)?.subject;

  // Core Logic: Determines if a segment is a Review, New Study, or Done
  const getTaskInfo = (segment: StudySegment): { type: TaskType, urgency: Urgency, relevantDate: string } => {
    const today = new Date().toISOString().split('T')[0];
    
    // 1. Spaced Repetition Logic (Review)
    if (segment.isCompleted) {
      if (!segment.nextReviewDate) return { type: 'done_for_now', urgency: 'future', relevantDate: '2099-01-01' };
      
      const reviewDate = segment.nextReviewDate;
      
      if (reviewDate <= today) {
        // It's due for review!
        const diffTime = new Date(today).getTime() - new Date(reviewDate).getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let urgency: Urgency = 'on_time';
        if (diffDays > 7) urgency = 'very_late';
        else if (diffDays > 0) urgency = 'late';
        
        return { type: 'review', urgency, relevantDate: reviewDate };
      } else {
        // Review is in the future
        return { type: 'done_for_now', urgency: 'future', relevantDate: reviewDate };
      }
    }

    // 2. Linear Plan Logic (New Study)
    const dueDate = segment.dueDate;
    if (dueDate <= today) {
        const diffTime = new Date(today).getTime() - new Date(dueDate).getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let urgency: Urgency = 'on_time';
        if (diffDays > 7) urgency = 'very_late';
        else if (diffDays > 0) urgency = 'late';
        
        return { type: 'new_study', urgency, relevantDate: dueDate };
    }

    return { type: 'new_study', urgency: 'future', relevantDate: dueDate };
  };

  // --- Statistics Calculation ---

  const stats = useMemo(() => {
    const totalTasks = allSegments.length;
    const completedInitial = allSegments.filter(s => s.isCompleted).length;
    const progress = totalTasks === 0 ? 0 : Math.round((completedInitial / totalTasks) * 100);
    
    let activeReviews = 0;
    let newStudiesToday = 0;
    let overdueCount = 0;

    allSegments.forEach(s => {
      const info = getTaskInfo(s);
      if (info.type === 'review') activeReviews++;
      if (info.type === 'new_study' && info.urgency !== 'future') newStudiesToday++;
      if (info.urgency === 'late' || info.urgency === 'very_late') overdueCount++;
    });

    return {
      progress,
      totalBooks: files.length,
      overdueCount,
      activeReviews,
      newStudiesToday,
      totalTasks
    };
  }, [allSegments, files]);

  // --- Calendar Logic ---

  const calendarDays = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      
      const tasksForDay = allSegments.filter(s => {
        const info = getTaskInfo(s);
        return info.relevantDate === dateStr;
      });
      
      let statusColor = 'bg-slate-50 border-slate-200 text-slate-400';
      
      if (tasksForDay.length > 0) {
        const hasReviews = tasksForDay.some(s => s.isCompleted); 
        const isToday = dateStr === new Date().toISOString().split('T')[0];

        if (isToday) {
           statusColor = 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-200';
        } else if (hasReviews) {
           statusColor = 'bg-purple-100 border-purple-300 text-purple-700'; 
        } else {
           statusColor = 'bg-blue-50 border-blue-200 text-blue-600';
        }
      }

      days.push({ date: dateStr, day: i, statusColor, taskCount: tasksForDay.length });
    }
    return days;
  }, [allSegments]);

  // --- Selected Date Logic ---

  const selectedDayTasks = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    
    // If selected date is TODAY, show everything pending (Overdue + Today)
    if (selectedDate === today) {
       return allSegments.filter(s => {
         const info = getTaskInfo(s);
         return info.type !== 'done_for_now' && info.urgency !== 'future';
       }).sort((a, b) => {
         // Sort: Reviews first, then High Priority, then Date
         const infoA = getTaskInfo(a);
         const infoB = getTaskInfo(b);
         if (infoA.type === 'review' && infoB.type !== 'review') return -1;
         if (infoA.type !== 'review' && infoB.type === 'review') return 1;
         return 0;
       });
    }

    // If future/past date selected, show exactly what is scheduled for that date
    return allSegments.filter(s => {
      const info = getTaskInfo(s);
      return info.relevantDate === selectedDate;
    });

  }, [allSegments, selectedDate]);

  const selectedDayStats = useMemo(() => {
    if (selectedDayTasks.length === 0) return null;
    const totalDuration = selectedDayTasks.reduce((acc, curr) => acc + curr.durationMinutes, 0);
    const reviewCount = selectedDayTasks.filter(s => s.isCompleted).length;
    return {
      hours: (totalDuration / 60).toFixed(1),
      reviews: reviewCount,
      new: selectedDayTasks.length - reviewCount,
      total: selectedDayTasks.length
    };
  }, [selectedDayTasks]);

  // --- Full Schedule Logic (Timeline) ---
  const fullTimeline = useMemo(() => {
    // Flatten all tasks into a single list sorted by date
    const list = allSegments.map(s => {
      const info = getTaskInfo(s);
      return { ...s, ...info };
    }).filter(s => s.relevantDate >= new Date().toISOString().split('T')[0]) // Only today and future
    .sort((a, b) => a.relevantDate.localeCompare(b.relevantDate));

    // Group by Date
    const grouped: Record<string, typeof list> = {};
    list.forEach(item => {
      if (!grouped[item.relevantDate]) grouped[item.relevantDate] = [];
      grouped[item.relevantDate].push(item);
    });
    
    return grouped;
  }, [allSegments]);

  return (
    <div className="p-8 max-w-7xl mx-auto animate-fade-in h-full flex flex-col overflow-y-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Gestão de Aprendizagem</h1>
        <p className="text-slate-500 mt-1">Gerencie suas revisões e novos conteúdos baseados no algoritmo SM-2.</p>
      </header>

      {/* --- GENERAL STATS --- */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between relative overflow-hidden">
           <div className="absolute top-0 left-0 w-1 h-full bg-purple-500"></div>
           <div>
             <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Revisões Pendentes</p>
             <p className="text-2xl font-bold text-slate-800 mt-1">{stats.activeReviews}</p>
             <p className="text-xs text-slate-500 mt-1">Repetição Espaçada</p>
           </div>
           <div className="p-3 bg-purple-50 text-purple-600 rounded-lg">
             <RefreshCw className="w-6 h-6" />
           </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between relative overflow-hidden">
           <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
           <div>
             <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Novos Estudos</p>
             <p className="text-2xl font-bold text-slate-800 mt-1">{stats.newStudiesToday}</p>
             <p className="text-xs text-slate-500 mt-1">Cronograma do Dia</p>
           </div>
           <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
             <BookOpen className="w-6 h-6" />
           </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
           <div>
             <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Em Atraso</p>
             <p className={`text-2xl font-bold mt-1 ${stats.overdueCount > 0 ? 'text-red-600' : 'text-slate-800'}`}>{stats.overdueCount}</p>
             <p className="text-xs text-slate-500 mt-1">Acumulados</p>
           </div>
           <div className={`p-3 rounded-lg ${stats.overdueCount > 0 ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-400'}`}>
             <AlertCircle className="w-6 h-6" />
           </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
           <div>
             <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Progresso Total</p>
             <p className="text-2xl font-bold text-slate-800 mt-1">{stats.progress}%</p>
             <p className="text-xs text-slate-500 mt-1">{stats.totalBooks} Livros</p>
           </div>
           <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
             <Target className="w-6 h-6" />
           </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 pb-10">
        
        {/* --- LEFT: CALENDAR VIEW --- */}
        <div className="flex-1">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-800 flex items-center">
                <CalendarIcon className="w-5 h-5 mr-2 text-indigo-600" />
                {new Date().toLocaleString('pt-BR', { month: 'long', year: 'numeric' })}
              </h2>
              <button 
                onClick={() => setIsFullScheduleOpen(true)}
                className="text-xs flex items-center bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded-lg transition-colors font-medium"
              >
                <ListFilter className="w-3 h-3 mr-1.5" /> Ver Cronograma Completo
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2 md:gap-3 mb-2">
              {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                <div key={d} className="text-center text-xs font-semibold text-slate-400 uppercase tracking-wider">{d}</div>
              ))}
            </div>
            
            <div className="grid grid-cols-7 gap-2 md:gap-3 mb-auto">
               {calendarDays.map((day) => (
                 <button
                   key={day.date}
                   onClick={() => setSelectedDate(day.date)}
                   className={`
                     aspect-square rounded-lg border flex flex-col items-center justify-center transition-all duration-200 relative
                     ${day.statusColor}
                     ${selectedDate === day.date ? 'ring-2 ring-indigo-500 ring-offset-2 z-10 shadow-md transform scale-105' : 'hover:shadow-sm hover:border-indigo-200'}
                   `}
                 >
                   <span className="text-sm font-bold">{day.day}</span>
                   {day.taskCount > 0 && (
                     <span className={`mt-1 text-[10px] font-medium px-1.5 rounded-full ${selectedDate === day.date ? 'bg-white/30' : 'bg-slate-900/5'}`}>
                       {day.taskCount}
                     </span>
                   )}
                 </button>
               ))}
            </div>

            <div className="mt-8 p-4 bg-slate-50 rounded-lg border border-slate-100 text-sm text-slate-500">
               <div className="flex items-start">
                 <BrainCircuit className="w-5 h-5 mr-3 text-indigo-500 flex-shrink-0 mt-0.5" />
                 <p>
                   <strong>Dica Científica:</strong> O algoritmo prioriza revisões (Roxo) sobre novos conteúdos. 
                   Sempre limpe suas revisões antes de iniciar capítulos novos para maximizar a retenção.
                 </p>
               </div>
            </div>
          </div>
        </div>

        {/* --- RIGHT: SELECTED DAY DETAILS --- */}
        <div className="w-full lg:w-[26rem]">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl h-[650px] flex flex-col overflow-hidden sticky top-4">
            
            {/* Header */}
            <div className="p-6 border-b border-slate-200 bg-white">
              <h3 className="font-bold text-slate-800 text-xl capitalize flex items-center">
                {new Date(selectedDate).toLocaleDateString('pt-BR', { weekday: 'long' })}
                {selectedDate === new Date().toISOString().split('T')[0] && (
                   <span className="ml-2 text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full uppercase tracking-wide">Hoje</span>
                )}
              </h3>
              <p className="text-slate-500 text-sm mb-4">
                {new Date(selectedDate).toLocaleDateString('pt-BR', { month: 'long', day: 'numeric', year: 'numeric' })}
              </p>
              
              {selectedDayStats ? (
                 <div className="flex gap-2">
                   <div className="flex-1 bg-purple-50 rounded border border-purple-100 p-2 text-center">
                     <div className="text-lg font-bold text-purple-700">{selectedDayStats.reviews}</div>
                     <div className="text-[10px] uppercase text-purple-400 font-semibold tracking-wider">Revisões</div>
                   </div>
                   <div className="flex-1 bg-blue-50 rounded border border-blue-100 p-2 text-center">
                     <div className="text-lg font-bold text-blue-700">{selectedDayStats.new}</div>
                     <div className="text-[10px] uppercase text-blue-400 font-semibold tracking-wider">Novos</div>
                   </div>
                   <div className="flex-1 bg-slate-50 rounded border border-slate-100 p-2 text-center">
                     <div className="text-lg font-bold text-slate-700">{selectedDayStats.hours}h</div>
                     <div className="text-[10px] uppercase text-slate-400 font-semibold tracking-wider">Tempo</div>
                   </div>
                 </div>
              ) : (
                <div className="p-3 text-sm text-slate-400 text-center bg-slate-50 rounded border border-slate-100">
                  Dia livre! Nenhum estudo agendado.
                </div>
              )}
            </div>
            
            {/* Task List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {selectedDayTasks.length === 0 ? (
                <div className="text-center py-12 text-slate-400 flex flex-col items-center">
                  <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                     <CheckCircle2 className="w-8 h-8 text-slate-300" />
                  </div>
                  <p>Tudo limpo por aqui.</p>
                </div>
              ) : (
                selectedDayTasks.map(task => {
                  const info = getTaskInfo(task);
                  const subject = getFileSubject(task.fileId);
                  
                  // Style based on Task Type
                  let borderClass = "";
                  let bgClass = "bg-white";
                  let icon = null;
                  let typeLabel = "";

                  if (info.type === 'review') {
                    borderClass = "border-l-4 border-purple-500";
                    icon = <RefreshCw className="w-4 h-4 text-purple-500" />;
                    typeLabel = "Revisão";
                    if (info.urgency === 'very_late') bgClass = "bg-red-50";
                  } else {
                    borderClass = "border-l-4 border-blue-500";
                    icon = <BookOpen className="w-4 h-4 text-blue-500" />;
                    typeLabel = "Novo Estudo";
                    if (info.urgency === 'very_late') bgClass = "bg-red-50";
                  }

                  return (
                    <div key={task.id} className={`${bgClass} p-4 rounded-lg border border-slate-100 ${borderClass} shadow-sm hover:shadow-md transition-all group relative`}>
                      
                      {/* Urgency Badge */}
                      {(info.urgency === 'late' || info.urgency === 'very_late') && (
                        <div className="absolute top-2 right-2 text-[10px] font-bold bg-red-100 text-red-600 px-2 py-0.5 rounded-full flex items-center">
                          <AlertTriangle className="w-3 h-3 mr-1" /> Atrasado
                        </div>
                      )}

                      <div className="flex justify-between items-start mb-2 mt-1">
                        <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center ${info.type === 'review' ? 'text-purple-600' : 'text-blue-600'}`}>
                              {icon} <span className="ml-1.5">{typeLabel}</span>
                            </span>
                            {subject && (
                              <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200 font-medium truncate max-w-[80px]">
                                {subject}
                              </span>
                            )}
                        </div>
                      </div>

                      <h4 className="font-bold text-slate-800 text-sm mb-1 leading-snug">
                        {task.title}
                      </h4>
                      <p className="text-xs text-slate-500 mb-2 truncate">{getFileTitle(task.fileId)}</p>
                      
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100/50">
                         <span className="text-xs text-slate-400 font-mono flex items-center">
                           <Clock className="w-3 h-3 mr-1" /> {task.durationMinutes} min
                         </span>
                         
                         <button 
                             onClick={() => onStartSession(task.id)}
                             className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-md hover:bg-slate-700 flex items-center transition-colors shadow-sm"
                           >
                             Iniciar <ArrowRight className="w-3 h-3 ml-1" />
                           </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

      </div>

      {/* FULL SCHEDULE MODAL */}
      {isFullScheduleOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex justify-end animate-in fade-in duration-200">
           <div className="w-full md:w-[600px] bg-white h-full shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-right duration-300">
              <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                 <div>
                   <h2 className="text-xl font-bold text-slate-800">Cronograma Completo</h2>
                   <p className="text-sm text-slate-500">Visão geral de todas as tarefas futuras</p>
                 </div>
                 <button onClick={() => setIsFullScheduleOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                    <X className="w-6 h-6 text-slate-500" />
                 </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {Object.keys(fullTimeline).length === 0 ? (
                  <div className="text-center py-20 text-slate-400">
                    <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-slate-200" />
                    <p>Você não tem tarefas futuras agendadas.</p>
                  </div>
                ) : (
                  Object.keys(fullTimeline).map(dateStr => {
                    const date = new Date(dateStr);
                    const isToday = dateStr === new Date().toISOString().split('T')[0];
                    
                    return (
                      <div key={dateStr}>
                        <div className={`sticky top-0 z-10 py-2 mb-3 bg-white/95 backdrop-blur border-b border-slate-100 flex items-baseline`}>
                           <span className={`text-lg font-bold mr-3 ${isToday ? 'text-indigo-600' : 'text-slate-800'}`}>
                             {date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}
                           </span>
                           <span className="text-xs font-semibold text-slate-400 uppercase">
                             {date.toLocaleDateString('pt-BR', { weekday: 'long' })}
                           </span>
                           {isToday && <span className="ml-2 text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">HOJE</span>}
                        </div>
                        
                        <div className="space-y-3 pl-4 border-l-2 border-slate-100">
                           {fullTimeline[dateStr].map(task => (
                             <div key={task.id} className="flex items-start group">
                                <div className={`mt-1.5 w-2 h-2 rounded-full mr-3 flex-shrink-0 ${task.type === 'review' ? 'bg-purple-400' : 'bg-blue-400'}`}></div>
                                <div className="flex-1 pb-3 border-b border-slate-50 last:border-0">
                                   <div className="flex justify-between">
                                     <h4 className="text-sm font-medium text-slate-800 group-hover:text-indigo-600 transition-colors">{task.title}</h4>
                                     <span className="text-xs text-slate-400 whitespace-nowrap ml-2">~{task.durationMinutes} min</span>
                                   </div>
                                   <div className="flex justify-between mt-1">
                                     <div className="flex gap-2 items-center">
                                         <p className="text-xs text-slate-500">{getFileTitle(task.fileId)}</p>
                                         {getFileSubject(task.fileId) && (
                                            <span className="text-[9px] bg-slate-100 text-slate-400 px-1.5 rounded border border-slate-200 uppercase font-bold">
                                                {getFileSubject(task.fileId)}
                                            </span>
                                         )}
                                     </div>
                                     <span className={`text-[10px] font-bold uppercase ${task.type === 'review' ? 'text-purple-500' : 'text-blue-500'}`}>
                                       {task.type === 'review' ? 'Revisão' : 'Novo'}
                                     </span>
                                   </div>
                                </div>
                             </div>
                           ))}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;