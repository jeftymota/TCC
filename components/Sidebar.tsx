import React from 'react';
import { LayoutDashboard, Library, PieChart, GraduationCap, LogOut, Download, Smartphone } from 'lucide-react';
import { ViewState, User, BeforeInstallPromptEvent } from '../types';

interface SidebarProps {
  currentView: ViewState;
  setView: (view: ViewState) => void;
  user: User | null;
  onLogout: () => void;
  installPrompt?: BeforeInstallPromptEvent | null;
  onInstall?: () => void;
  isStandalone?: boolean;
}

// Mantenha sincronizado com o sw.js para saber se o update funcionou
const APP_VERSION = "v1.0"; 

const Sidebar: React.FC<SidebarProps> = ({ currentView, setView, user, onLogout, installPrompt, onInstall, isStandalone }) => {
  const navItems = [
    { id: 'DASHBOARD' as ViewState, icon: LayoutDashboard, label: 'Painel' },
    { id: 'LIBRARY' as ViewState, icon: Library, label: 'Biblioteca' },
    { id: 'ANALYTICS' as ViewState, icon: PieChart, label: 'Progresso' },
  ];

  return (
    <aside className="fixed left-0 top-0 h-screen w-20 md:w-64 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 shadow-xl z-50 transition-all duration-300">
      <div className="h-20 flex items-center justify-center md:justify-start md:px-6 border-b border-slate-800">
        <GraduationCap className="w-8 h-8 text-indigo-400" />
        <span className="hidden md:block ml-3 font-bold text-xl text-white tracking-tight">StudyFlow</span>
      </div>

      <nav className="flex-1 py-8 flex flex-col gap-2 px-3">
        {navItems.map((item) => {
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`flex items-center p-3 rounded-xl transition-all duration-200 group ${
                isActive 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' 
                  : 'hover:bg-slate-800 hover:text-white'
              }`}
            >
              <item.icon className={`w-6 h-6 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'}`} />
              <span className={`hidden md:block ml-4 font-medium ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'}`}>
                {item.label}
              </span>
            </button>
          );
        })}

        {/* PWA Install Button (Always visible if NOT installed) */}
        {!isStandalone && (
           <button
             onClick={onInstall}
             className="flex items-center p-3 rounded-xl transition-all duration-200 group mt-4 border border-slate-700 hover:bg-slate-800 hover:border-slate-600"
           >
             {installPrompt ? (
                 <Download className="w-6 h-6 text-emerald-400" />
             ) : (
                 <Smartphone className="w-6 h-6 text-slate-400" />
             )}
             <span className="hidden md:block ml-4 font-medium text-slate-300 group-hover:text-white">
               Instalar App
             </span>
           </button>
        )}
      </nav>

      {/* User Profile Section */}
      {user && (
        <div className="p-4 border-t border-slate-800 bg-slate-900/50">
           <div className="flex items-center gap-3 mb-4 md:mb-0 justify-center md:justify-start">
              <img 
                src={user.picture} 
                alt={user.name} 
                className="w-10 h-10 rounded-full border-2 border-indigo-500 shadow-md"
                referrerPolicy="no-referrer"
              />
              <div className="hidden md:block overflow-hidden">
                <p className="text-sm font-bold text-white truncate">{user.name}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
           </div>
           <div className="flex items-center justify-between mt-3">
              <span className="text-[10px] text-slate-600 hidden md:inline">Versão {APP_VERSION}</span>
              <button 
                onClick={onLogout}
                className="p-2 text-xs font-medium text-slate-500 hover:text-red-400 hover:bg-red-950/30 rounded-lg transition-colors flex items-center"
                title="Sair"
              >
                  <LogOut className="w-4 h-4" />
              </button>
           </div>
        </div>
      )}

      {!user && (
         <div className="p-4 border-t border-slate-800 text-xs text-center md:text-left text-slate-500">
            <span className="hidden md:inline">StudyFlow {APP_VERSION} Alpha</span>
         </div>
      )}
    </aside>
  );
};

export default Sidebar;