import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Library from './pages/Library';
import Analytics from './pages/Analytics';
import StudySession from './pages/StudySession';
import Login from './pages/Login';
import { ViewState, User, BeforeInstallPromptEvent } from './types';
import { db } from './lib/storage';
import { X, Share, PlusSquare, MoreVertical, Smartphone, Monitor, CheckCircle2, AlertTriangle, ExternalLink, Info, Download, Code2 } from 'lucide-react';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<ViewState>('DASHBOARD');
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  
  // PWA Install State
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [isBlobUrl, setIsBlobUrl] = useState(false);

  useEffect(() => {
    db.init(); // Initialize seed data

    // Check if running in standalone mode (already installed)
    const checkStandalone = () => {
      const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || 
                               (window.navigator as any).standalone === true;
      setIsStandalone(isStandaloneMode);
    };
    
    // Check if Device is iOS
    const checkIOS = () => {
      const userAgent = window.navigator.userAgent.toLowerCase();
      return /iphone|ipad|ipod/.test(userAgent);
    };

    // Check if running inside an iframe
    const checkIframe = () => {
      try {
        return window.self !== window.top;
      } catch (e) {
        return true;
      }
    };

    // Check if running as a Blob (Preview Environment)
    const checkBlob = () => {
        return window.location.protocol === 'blob:';
    };

    setIsIOS(checkIOS());
    setIsInIframe(checkIframe());
    setIsBlobUrl(checkBlob());
    checkStandalone();
    window.addEventListener('resize', checkStandalone);

    // Capture PWA install prompt logic
    if (window.deferredPrompt) {
      setDeferredPrompt(window.deferredPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault(); 
      window.deferredPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('resize', checkStandalone);
    };
  }, []);

  const handleInstallClick = async () => {
    // Try to use the state prompt, or fallback to the global one
    const promptEvent = deferredPrompt || window.deferredPrompt;

    if (promptEvent) {
      promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
        window.deferredPrompt = null;
      }
    } else {
      // Show manual instructions modal if automatic prompt is not available
      setShowInstallModal(true);
    }
  };

  const handleStartSession = (segmentId: string) => {
    setActiveSegmentId(segmentId);
    setCurrentView('STUDY_SESSION');
  };

  const handleLogout = () => {
    setUser(null);
    setCurrentView('DASHBOARD');
  };

  // --- COMPONENT: Install Instructions Modal ---
  const InstallModal = () => (
    <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
       <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl relative">
          <button 
            onClick={() => setShowInstallModal(false)}
            className="absolute top-4 right-4 p-2 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>

          <div className="p-6">
            <div className="w-14 h-14 bg-indigo-100 rounded-full flex items-center justify-center mb-4 mx-auto">
               {isIOS ? <Smartphone className="w-8 h-8 text-indigo-600" /> : <Monitor className="w-8 h-8 text-indigo-600" />}
            </div>
            
            <h2 className="text-xl font-bold text-slate-900 mb-2 text-center">Instalar Aplicativo</h2>
            
            {/* SCENARIO 1: BLOB URL (PREVIEW ENVIRONMENT) */}
            {isBlobUrl ? (
                <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4 text-left">
                    <div className="flex items-start mb-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600 mr-2 flex-shrink-0" />
                    <p className="text-sm font-bold text-amber-800">Modo de Visualização (Blob)</p>
                    </div>
                    <p className="text-xs text-amber-700 mb-3 leading-relaxed">
                    Você está rodando o app em um ambiente de visualização temporário do editor. 
                    O navegador <strong>bloqueia a instalação PWA</strong> neste modo por segurança.
                    </p>
                    <div className="p-3 bg-white rounded border border-amber-100 text-xs text-slate-600">
                        <div className="font-bold mb-1 flex items-center"><Code2 className="w-3 h-3 mr-1"/> Como testar a instalação?</div>
                        Baixe o código e execute localmente (localhost) ou publique em um servidor real (Vercel/Netlify).
                    </div>
                </div>

            /* SCENARIO 2: IFRAME (EMBEDDED) BUT NOT BLOB */
            ) : isInIframe ? (
              <div className="mb-6 bg-blue-50 border border-blue-200 rounded-xl p-4 text-left">
                <div className="flex items-start mb-2">
                  <Info className="w-5 h-5 text-blue-600 mr-2 flex-shrink-0" />
                  <p className="text-sm font-bold text-blue-800">Modo Iframe Detectado</p>
                </div>
                <p className="text-xs text-blue-700 mb-3 leading-relaxed">
                  O navegador não permite instalar apps que estão dentro de outra janela.
                </p>
                <button 
                  onClick={() => window.open(window.location.href, '_blank')}
                  className="w-full flex items-center justify-center py-2 bg-blue-100 hover:bg-blue-200 text-blue-900 rounded-lg text-sm font-bold transition-colors"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Abrir em Nova Aba para Instalar
                </button>
              </div>

            /* SCENARIO 3: NORMAL BROWSER (MANUAL INSTRUCTIONS) */
            ) : (
              <>
                <p className="text-slate-500 text-sm mb-6 text-center">
                    Siga os passos manuais para adicionar à sua tela:
                </p>
                {isIOS ? (
                    <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <div className="flex items-start">
                        <div className="bg-white p-1.5 rounded-md border border-slate-200 mr-3 shadow-sm">
                            <Share className="w-5 h-5 text-blue-500" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-700">1. Toque em Compartilhar</p>
                            <p className="text-xs text-slate-500">Busque o ícone na barra inferior (iPhone) ou superior (iPad).</p>
                        </div>
                    </div>
                    <div className="w-full h-px bg-slate-200"></div>
                    <div className="flex items-start">
                        <div className="bg-white p-1.5 rounded-md border border-slate-200 mr-3 shadow-sm">
                            <PlusSquare className="w-5 h-5 text-slate-700" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-700">2. Adicionar à Tela de Início</p>
                            <p className="text-xs text-slate-500">Role para baixo nas opções e selecione esta opção.</p>
                        </div>
                    </div>
                    </div>
                ) : (
                    <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <div className="flex items-start">
                        <div className="bg-white p-1.5 rounded-md border border-slate-200 mr-3 shadow-sm">
                            <MoreVertical className="w-5 h-5 text-slate-600" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-700">1. Abra o Menu do Navegador</p>
                            <p className="text-xs text-slate-500">Clique nos três pontinhos no canto superior direito.</p>
                        </div>
                    </div>
                    <div className="w-full h-px bg-slate-200"></div>
                    <div className="flex items-start">
                        <div className="bg-white p-1.5 rounded-md border border-slate-200 mr-3 shadow-sm">
                            <CheckCircle2 className="w-5 h-5 text-green-600" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-700">2. Instalar aplicativo</p>
                            <p className="text-xs text-slate-500">Procure por "Instalar StudyFlow" ou "Adicionar à tela inicial".</p>
                        </div>
                    </div>
                    <div className="mt-3 p-2 bg-blue-50 text-blue-700 text-[10px] rounded border border-blue-100 flex items-start">
                        <Info className="w-3 h-3 mr-1.5 flex-shrink-0 mt-0.5" />
                        Se a opção não aparecer, verifique se você não está em uma Janela Anônima.
                    </div>
                    </div>
                )}
              </>
            )}
          </div>
          
          <div className="p-4 bg-slate-50 border-t border-slate-100 text-center">
             <button 
               onClick={() => setShowInstallModal(false)}
               className="text-indigo-600 text-sm font-bold hover:underline"
             >
               Entendi
             </button>
          </div>
       </div>
    </div>
  );

  // Auth Guard: If no user, show Login Screen
  if (!user) {
    return (
      <>
        <Login 
          onLogin={setUser} 
          installPrompt={deferredPrompt || window.deferredPrompt} 
          onInstall={handleInstallClick}
          isStandalone={isStandalone}
        />
        {showInstallModal && <InstallModal />}
      </>
    );
  }

  const renderContent = () => {
    switch (currentView) {
      case 'DASHBOARD':
        return <Dashboard onStartSession={handleStartSession} />;
      case 'LIBRARY':
        return <Library onStartSession={handleStartSession} />;
      case 'ANALYTICS':
        return <Analytics />;
      case 'STUDY_SESSION':
        if (!activeSegmentId) return <Dashboard onStartSession={handleStartSession} />;
        return <StudySession segmentId={activeSegmentId} onExit={() => setCurrentView('DASHBOARD')} />;
      default:
        return <Dashboard onStartSession={handleStartSession} />;
    }
  };

  if (currentView === 'STUDY_SESSION') {
    return renderContent(); // Full screen
  }

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800 font-sans">
      <Sidebar 
        currentView={currentView} 
        setView={setCurrentView} 
        user={user}
        onLogout={handleLogout}
        installPrompt={deferredPrompt || window.deferredPrompt}
        onInstall={handleInstallClick}
        isStandalone={isStandalone}
      />
      <main className="flex-1 md:ml-64 overflow-hidden h-full">
        {renderContent()}
      </main>
      
      {/* GLOBAL INSTALL MODAL */}
      {showInstallModal && <InstallModal />}
    </div>
  );
};

export default App;