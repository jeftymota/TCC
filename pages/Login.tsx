import React, { useState, useEffect } from 'react';
import { loginWithGoogle } from '../lib/googleDrive';
import { User, BeforeInstallPromptEvent } from '../types';
import { GraduationCap, Loader2, User as UserIcon, AlertTriangle, Copy, Check, Info, ArrowRight, ShieldAlert, Settings, Users, Cookie, Download, Smartphone } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
  installPrompt?: BeforeInstallPromptEvent | null;
  onInstall?: () => void;
  isStandalone?: boolean;
}

const Login: React.FC<LoginProps> = ({ onLogin, installPrompt, onInstall, isStandalone }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originUrl, setOriginUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [showConfig, setShowConfig] = useState(false); // Controls visibility of config box

  useEffect(() => {
    // Captura a URL exata do navegador
    setOriginUrl(window.location.origin);
  }, []);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(originUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError(null);
    setShowConfig(false); 
    try {
      const user = await loginWithGoogle();
      onLogin(user);
    } catch (err: any) {
      console.error("Login Error:", err);
      
      let msg = "Falha na autenticação.";
      let autoShowConfig = true;

      if (err.type === 'token_failed') msg = "O token de acesso falhou.";
      if (err.error === 'popup_closed_by_user') {
        msg = "Login cancelado (janela fechada).";
        autoShowConfig = false; // User action, usually not a config error
      }
      if (err.error === 'access_denied') {
        msg = "Acesso negado. Você se adicionou como 'Usuário de Teste'?";
      }
      
      // Detection of Origin Mismatch based on error object or context
      const errString = JSON.stringify(err);
      if (typeof err === 'object' && (errString.includes("origin_mismatch") || err.error === 'idpiframe_initialization_failed')) {
         msg = "ERRO DE ORIGEM: O link deste site não está autorizado.";
      }

      setShowConfig(autoShowConfig);
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestLogin = () => {
    onLogin({
      name: "Visitante",
      email: "visitante@studyflow.app",
      picture: "https://ui-avatars.com/api/?name=Guest+User&background=random&color=fff&background=6366f1",
      accessToken: "guest_token"
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl flex overflow-hidden min-h-[600px] animate-in fade-in zoom-in duration-500">
        
        {/* Left Side - Hero */}
        <div className="w-1/2 bg-slate-50 p-12 hidden lg:flex flex-col justify-between relative overflow-hidden">
           <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-100 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob"></div>
           <div className="absolute -bottom-8 -left-8 w-64 h-64 bg-purple-100 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000"></div>
           
           <div className="relative z-10">
             <div className="flex items-center gap-3 mb-8">
               <div className="p-2 bg-indigo-600 rounded-lg">
                 <GraduationCap className="w-8 h-8 text-white" />
               </div>
               <span className="text-2xl font-bold text-slate-800 tracking-tight">StudyFlow</span>
             </div>
             
             <h1 className="text-4xl font-bold text-slate-900 leading-tight mb-6">
               Aprenda mais rápido com ciência cognitiva.
             </h1>
             <p className="text-lg text-slate-600 leading-relaxed">
               Sistema de repetição espaçada e gerenciamento de conteúdo. Sincronize com Google Drive ou use arquivos locais.
             </p>
           </div>
           
           <div className="text-xs text-slate-400 mt-auto relative z-10">
             &copy; 2024 StudyFlow. Algoritmo SM-2 v1.0
           </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="w-full lg:w-1/2 p-8 md:p-12 flex flex-col justify-center relative overflow-y-auto">
           
           {/* Debug Toggle (Top Right) */}
           <button 
             onClick={() => setShowConfig(!showConfig)}
             className="absolute top-6 right-6 p-2 text-slate-300 hover:text-slate-500 hover:bg-slate-100 rounded-full transition-colors"
             title="Ajuda com Login"
           >
             <Settings className="w-5 h-5" />
           </button>

           <div className="max-w-sm mx-auto w-full pt-10 lg:pt-0">
             <div className="text-center mb-8">
               <h2 className="text-3xl font-bold text-slate-900 mb-2">Bem-vindo</h2>
               <p className="text-slate-500">Faça login para sincronizar sua biblioteca.</p>
             </div>

             {/* Error Message */}
             {error && (
               <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl text-left animate-in fade-in">
                 <div className="flex items-center mb-1 text-red-700 font-bold text-sm">
                   <AlertTriangle className="w-4 h-4 mr-2" /> Ops! Algo deu errado
                 </div>
                 <p className="text-xs text-red-600 break-words">{error}</p>
               </div>
             )}

             {/* HELP BOX - Troubleshooting Checklist */}
             {(showConfig || error) && (
               <div className="mb-6 bg-slate-50 border border-slate-200 rounded-lg text-left shadow-sm animate-in slide-in-from-top-2 overflow-hidden">
                  <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex items-center">
                    <ShieldAlert className="w-4 h-4 text-slate-600 mr-2" />
                    <span className="text-xs font-bold text-slate-700 uppercase">Diagnóstico de Login</span>
                  </div>
                  
                  <div className="p-4 space-y-4">
                    {/* Item 1: URL */}
                    <div>
                      <div className="flex items-start mb-1">
                         <span className="text-xs font-bold text-slate-700">1. A URL está autorizada?</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mb-1 leading-snug">
                        Esta URL deve estar em <strong>"Origens JavaScript autorizadas"</strong> no Google Cloud:
                      </p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 bg-white border border-slate-200 p-1.5 rounded text-[10px] font-mono text-slate-600 overflow-x-auto whitespace-nowrap scrollbar-hide select-all">
                          {originUrl}
                        </code>
                        <button onClick={copyToClipboard} className="text-slate-400 hover:text-indigo-600"><Copy className="w-3 h-3" /></button>
                      </div>
                    </div>

                    {/* Item 2: Test Users */}
                    <div className="flex items-start">
                       <Users className="w-4 h-4 text-amber-500 mr-2 flex-shrink-0 mt-0.5" />
                       <div>
                         <p className="text-xs font-bold text-slate-700">2. Você é um Usuário de Teste?</p>
                         <p className="text-[10px] text-slate-500 leading-snug mt-0.5">
                           No Google Cloud, vá em <strong>"Tela de permissão OAuth"</strong> e adicione seu email na lista de <strong>"Usuários de teste"</strong>. Sem isso, o login é bloqueado.
                         </p>
                       </div>
                    </div>

                    {/* Item 3: Cookies */}
                    <div className="flex items-start">
                       <Cookie className="w-4 h-4 text-amber-500 mr-2 flex-shrink-0 mt-0.5" />
                       <div>
                         <p className="text-xs font-bold text-slate-700">3. Cookies de Terceiros</p>
                         <p className="text-[10px] text-slate-500 leading-snug mt-0.5">
                           Não use modo <strong>Incógnito/Anônimo</strong>. Verifique se seu navegador não está bloqueando cookies do Google.
                         </p>
                       </div>
                    </div>
                  </div>
               </div>
             )}

             <div className="space-y-4">
                <button
                  onClick={handleGoogleLogin}
                  disabled={isLoading}
                  className="w-full py-4 px-6 bg-white border-2 border-slate-200 hover:border-indigo-500 hover:bg-slate-50 text-slate-700 font-bold rounded-xl transition-all duration-200 flex items-center justify-center group relative overflow-hidden shadow-sm hover:shadow-md"
                >
                    {isLoading ? (
                      <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                    ) : (
                    <>
                        <img src="https://www.google.com/favicon.ico" alt="G" className="w-5 h-5 mr-3" />
                        <span>Entrar com Google</span>
                    </>
                    )}
                </button>
                
                <div className="relative flex py-2 items-center">
                    <div className="flex-grow border-t border-slate-200"></div>
                    <span className="flex-shrink-0 mx-4 text-slate-400 text-xs uppercase font-bold">Ou</span>
                    <div className="flex-grow border-t border-slate-200"></div>
                </div>

                <button
                  onClick={handleGuestLogin}
                  className="w-full py-4 px-6 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl transition-all duration-200 flex items-center justify-center group"
                >
                    <UserIcon className="w-5 h-5 mr-2" />
                    <span>Modo Visitante (Offline)</span>
                    <ArrowRight className="w-4 h-4 ml-2 opacity-50 group-hover:opacity-100 transition-opacity" />
                </button>
             </div>
             
             {/* Install PWA Button (Always visible if NOT installed) */}
             {!isStandalone && (
               <div className="mt-8 pt-6 border-t border-slate-100 text-center animate-in fade-in slide-in-from-bottom-4">
                 <p className="text-xs text-slate-400 mb-3">Gostou do App? Instale no seu dispositivo.</p>
                 <button 
                   onClick={onInstall}
                   className="inline-flex items-center px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-900 transition-colors shadow-lg shadow-slate-300 text-sm font-medium"
                 >
                   {installPrompt ? (
                       <Download className="w-4 h-4 mr-2" />
                   ) : (
                       <Smartphone className="w-4 h-4 mr-2" />
                   )}
                   Instalar StudyFlow
                 </button>
               </div>
             )}

           </div>
        </div>
      </div>
    </div>
  );
};

export default Login;