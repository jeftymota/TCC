import React, { useState, useRef, useMemo } from 'react';
import { db } from '../lib/storage';
import { generateSchedule } from '../lib/planner';
import { extractPDFStructure } from '../lib/pdf'; 
import { StudyFile, StudySegment } from '../types';
import { listPDFFiles, downloadFile, DriveFile } from '../lib/googleDrive';
import { Plus, Book, Clock, CalendarCheck, Loader2, Save, Upload, CheckCircle2, AlertCircle, Wand2, Trash2, Edit3, ArrowDown, ChevronRight, List, Calendar, Tag, Cloud, X } from 'lucide-react';

const generateId = () => Math.random().toString(36).substr(2, 9);

interface LibraryProps {
  onStartSession: (segmentId: string) => void;
}

const Library: React.FC<LibraryProps> = ({ onStartSession }) => {
  const [files, setFiles] = useState<StudyFile[]>(db.getFiles());
  const [segments, setSegments] = useState<StudySegment[]>(db.getSegments());
  
  // Wizard State
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  // Step 1: Upload, Step 2: Edit Structure (Cutting), Step 3: Config Time, Step 4: Preview/Save
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isLoading, setIsLoading] = useState(false);
  
  // Wizard Data
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadForm, setUploadForm] = useState({ title: '', pages: '', author: '', subject: '' });
  
  // Drive State
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [isDriveLoading, setIsDriveLoading] = useState(false);
  
  // The structure detected or manually edited
  const [chapters, setChapters] = useState<{id: string, title: string, start: number, end: number}[]>([]);
  
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const [generatedPlan, setGeneratedPlan] = useState<StudySegment[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<string>('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingSubjects = useMemo(() => {
    const subjects = new Set(files.map(f => f.subject).filter(Boolean));
    return Array.from(subjects);
  }, [files]);

  const refreshData = () => {
    setFiles(db.getFiles());
    setSegments(db.getSegments());
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      processSelectedFile(file);
    }
  };

  const processSelectedFile = (file: File) => {
    setSelectedFile(file);
    setScanError(null);
    
    const nameWithoutExt = file.name.replace(/\.pdf$/i, '');
    setUploadForm(prev => ({
      ...prev,
      title: nameWithoutExt,
      pages: '' 
    }));
  };

  // --- GOOGLE DRIVE LOGIC ---

  const openDrivePicker = async () => {
    setIsDriveLoading(true);
    try {
      const files = await listPDFFiles();
      setDriveFiles(files);
      setIsDriveModalOpen(true);
    } catch (error) {
      console.error(error);
      alert("Erro ao conectar com Google Drive. Verifique se configurou a API_KEY e CLIENT_ID no código.");
    } finally {
      setIsDriveLoading(false);
    }
  };

  const importFromDrive = async (fileId: string, fileName: string) => {
    setIsDriveLoading(true);
    try {
      const blob = await downloadFile(fileId);
      const file = new File([blob], fileName, { type: 'application/pdf' });
      
      // Close Drive modal, open Wizard
      setIsDriveModalOpen(false);
      setIsWizardOpen(true);
      setStep(1);
      processSelectedFile(file);
      
    } catch (error) {
      console.error(error);
      alert("Falha ao baixar arquivo do Drive.");
    } finally {
      setIsDriveLoading(false);
    }
  };

  // ---------------------------

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    
    setIsLoading(true);
    setScanError(null);
    setScanStatus("Lendo estrutura do PDF...");

    try {
      const info = await extractPDFStructure(selectedFile);
      setUploadForm(prev => ({ ...prev, pages: info.pageCount.toString() }));

      let detectedChapters = [];
      
      if (info.chapters && info.chapters.length > 0) {
        setScanStatus(`Encontrados ${info.chapters.length} tópicos. Organizando...`);
        for (let i = 0; i < info.chapters.length; i++) {
          const current = info.chapters[i];
          const next = info.chapters[i + 1];
          const endPage = next ? Math.max(current.pageNumber, next.pageNumber - 1) : info.pageCount;
          
          if (endPage >= current.pageNumber) {
             detectedChapters.push({
               id: generateId(),
               title: current.title,
               start: current.pageNumber,
               end: endPage
             });
          }
        }
      } else {
        setScanStatus("Nenhuma estrutura clara detectada. Criando divisão base...");
        const chunkSize = 20; 
        const totalChunks = Math.ceil(info.pageCount / chunkSize);
        
        for (let i = 0; i < totalChunks; i++) {
          const start = (i * chunkSize) + 1;
          const end = Math.min((i + 1) * chunkSize, info.pageCount);
          detectedChapters.push({
            id: generateId(),
            title: `Parte ${i+1}`,
            start,
            end
          });
        }
      }

      setChapters(detectedChapters);
      setStep(2); 

    } catch (err) {
      console.error("Scan error", err);
      setScanError("Não foi possível ler o PDF. Verifique o arquivo.");
    } finally {
      setIsLoading(false);
      setScanStatus("");
    }
  };

  const updateChapter = (id: string, field: 'title' | 'start' | 'end', value: string | number) => {
    setChapters(prev => prev.map(ch => {
      if (ch.id === id) {
        return { ...ch, [field]: value };
      }
      return ch;
    }));
  };

  const removeChapter = (id: string) => {
    setChapters(prev => prev.filter(ch => ch.id !== id));
  };

  const addChapter = () => {
    const last = chapters[chapters.length - 1];
    const nextStart = last ? last.end + 1 : 1;
    setChapters(prev => [...prev, {
      id: generateId(),
      title: 'Nova Seção',
      start: nextStart,
      end: nextStart + 10
    }]);
  };

  const handleGeneratePlan = () => {
    if (!selectedFile) return;

    const newFileId = generateId();
    
    const finalChapters = chapters.map(c => ({
      title: c.title,
      start: Number(c.start),
      end: Number(c.end)
    }));

    const plan = generateSchedule(newFileId, finalChapters, dailyMinutes, 3, startDate);
    setGeneratedPlan(plan);
    setStep(4);
  };

  const handleConfirmPlan = () => {
    if (!selectedFile) return;

    const newFileId = generatedPlan[0].fileId;
    
    const newFile: StudyFile = {
      id: newFileId,
      title: uploadForm.title,
      author: uploadForm.author || 'Autor Desconhecido',
      subject: uploadForm.subject || 'Geral',
      pageCount: parseInt(uploadForm.pages) || 0,
      importedAt: new Date().toISOString(),
      fileName: selectedFile.name
    };

    db.registerFile(newFileId, selectedFile);
    db.addFile(newFile);
    db.addSegmentsBatch(generatedPlan);
    db.savePreferences({ dailyStudyMinutes: dailyMinutes });
    
    refreshData();
    setIsWizardOpen(false);
    
    setStep(1);
    setUploadForm({ title: '', pages: '', author: '', subject: '' });
    setSelectedFile(null);
    setChapters([]);
    setStartDate(new Date().toISOString().split('T')[0]);
  };

  return (
    <div className="p-8 max-w-6xl mx-auto h-full overflow-y-auto pb-20">
      <div className="flex justify-between items-center mb-10">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Sua Biblioteca</h1>
          <p className="text-slate-500 mt-1">Importe materiais e organize seus estudos por matérias.</p>
        </div>
        
        <div className="flex gap-3">
          <button 
            onClick={openDrivePicker}
            disabled={isDriveLoading}
            className="flex items-center px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg transition-colors font-medium"
          >
             {isDriveLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Cloud className="w-5 h-5 mr-2 text-indigo-500" />}
             Importar do Drive
          </button>
          
          <button 
            onClick={() => setIsWizardOpen(true)}
            className="flex items-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors shadow-lg shadow-indigo-200"
          >
            <Plus className="w-5 h-5 mr-2" /> Novo Material
          </button>
        </div>
      </div>

      {/* DRIVE PICKER MODAL */}
      {isDriveModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
           <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]">
             <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-bold text-slate-800 flex items-center">
                  <Cloud className="w-5 h-5 mr-2 text-indigo-600" /> Seus PDFs no Drive
                </h3>
                <button onClick={() => setIsDriveModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
             </div>
             
             <div className="flex-1 overflow-y-auto p-2">
                {isDriveLoading ? (
                  <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin mb-2 text-indigo-500" />
                    <p>Baixando...</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {driveFiles.length === 0 ? (
                      <p className="p-4 text-center text-slate-400">Nenhum PDF encontrado no seu Drive.</p>
                    ) : (
                      driveFiles.map(f => (
                         <button 
                           key={f.id} 
                           onClick={() => importFromDrive(f.id, f.name)}
                           className="w-full flex items-center p-3 hover:bg-indigo-50 rounded-lg text-left transition-colors group"
                         >
                            <div className="w-10 h-10 bg-red-50 text-red-500 rounded flex items-center justify-center mr-3 group-hover:bg-red-100 transition-colors">
                               <Book className="w-5 h-5" />
                            </div>
                            <div className="flex-1 overflow-hidden">
                               <p className="font-medium text-slate-700 truncate">{f.name}</p>
                               <p className="text-xs text-slate-400">{f.size ? (parseInt(f.size)/1024/1024).toFixed(2) + ' MB' : 'Tamanho desc.'}</p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-300" />
                         </button>
                      ))
                    )}
                  </div>
                )}
             </div>
           </div>
        </div>
      )}

      {/* WIZARD MODAL */}
      {isWizardOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
               <div>
                 <h2 className="text-xl font-bold text-slate-800">Novo Material de Estudo</h2>
                 <div className="flex items-center gap-2 mt-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${step === 1 ? 'bg-indigo-100 text-indigo-700 font-bold' : 'text-slate-400'}`}>1. Arquivo</span>
                    <ChevronRight className="w-3 h-3 text-slate-300" />
                    <span className={`text-xs px-2 py-0.5 rounded-full ${step === 2 ? 'bg-indigo-100 text-indigo-700 font-bold' : 'text-slate-400'}`}>2. Conteúdo</span>
                    <ChevronRight className="w-3 h-3 text-slate-300" />
                    <span className={`text-xs px-2 py-0.5 rounded-full ${step === 3 ? 'bg-indigo-100 text-indigo-700 font-bold' : 'text-slate-400'}`}>3. Planejamento</span>
                    <ChevronRight className="w-3 h-3 text-slate-300" />
                    <span className={`text-xs px-2 py-0.5 rounded-full ${step === 4 ? 'bg-indigo-100 text-indigo-700 font-bold' : 'text-slate-400'}`}>4. Confirmar</span>
                 </div>
               </div>
               <button onClick={() => setIsWizardOpen(false)} className="text-slate-400 hover:text-slate-600">Fechar</button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
              
              {/* STEP 1: UPLOAD */}
              {step === 1 && (
                <form onSubmit={handleScan} className="space-y-4 max-w-xl mx-auto">
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileSelect} 
                    className="hidden" 
                    accept="application/pdf"
                  />
                  
                  <div 
                    onClick={() => fileInputRef.current?.click()} 
                    className={`p-10 border-2 border-dashed rounded-2xl text-center mb-6 transition-all cursor-pointer group ${selectedFile ? 'border-green-400 bg-green-50' : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50'}`}
                  >
                    {selectedFile ? (
                      <div className="flex flex-col items-center text-green-700 animate-in zoom-in duration-300">
                        <CheckCircle2 className="w-12 h-12 mb-3" />
                        <p className="font-bold text-lg">{selectedFile.name}</p>
                        <p className="text-sm opacity-70">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <div className="w-16 h-16 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <Upload className="w-8 h-8" />
                        </div>
                        <p className="text-lg font-medium text-slate-700">Clique para selecionar o PDF localmente</p>
                        <p className="text-sm text-slate-400 mt-1">Ou feche e use o botão do Google Drive</p>
                      </div>
                    )}
                  </div>

                  {scanError && (
                    <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm flex items-center mb-4 border border-red-100">
                      <AlertCircle className="w-4 h-4 mr-2" /> {scanError}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Título</label>
                      <input required value={uploadForm.title} onChange={e => setUploadForm({...uploadForm, title: e.target.value})} className="w-full border border-slate-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 bg-white" placeholder="Ex: Clean Code" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Autor</label>
                      <input value={uploadForm.author} onChange={e => setUploadForm({...uploadForm, author: e.target.value})} className="w-full border border-slate-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 bg-white" placeholder="Opcional" />
                    </div>
                  </div>

                  <div className="mt-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center">
                       <Tag className="w-3 h-3 mr-1" /> Matéria / Tópico
                    </label>
                    <input 
                       list="subjects-list"
                       value={uploadForm.subject} 
                       onChange={e => setUploadForm({...uploadForm, subject: e.target.value})} 
                       className="w-full border border-slate-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 bg-white" 
                       placeholder="Ex: Matemática, História, Programação..." 
                    />
                    <datalist id="subjects-list">
                      {existingSubjects.map(sub => (
                        <option key={sub} value={sub} />
                      ))}
                    </datalist>
                  </div>

                  <div className="flex justify-end pt-6">
                    <button disabled={isLoading || !uploadForm.title || !selectedFile} type="submit" className="flex items-center px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-200">
                      {isLoading ? 
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin"/> {scanStatus || "Analisando..."}</> 
                        : <><Wand2 className="w-4 h-4 mr-2" /> Analisar Estrutura</>
                      }
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2: CONTENT EDITOR */}
              {step === 2 && (
                <div className="animate-in slide-in-from-right duration-300 h-full flex flex-col">
                  <div className="mb-4 flex items-center justify-between">
                     <div>
                       <h3 className="font-bold text-slate-800 text-lg flex items-center"><Edit3 className="w-5 h-5 mr-2 text-indigo-600"/> Definir Cortes de Conteúdo</h3>
                       <p className="text-sm text-slate-500">Ajuste os capítulos, remova partes inúteis ou una seções pequenas.</p>
                     </div>
                     <button onClick={addChapter} className="text-xs flex items-center bg-white border border-slate-300 px-3 py-1.5 rounded-lg hover:bg-slate-50 font-medium text-slate-700">
                        <Plus className="w-3 h-3 mr-1" /> Adicionar Seção
                     </button>
                  </div>

                  <div className="flex-1 overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-sm">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3 w-16">#</th>
                          <th className="px-4 py-3">Título da Seção</th>
                          <th className="px-4 py-3 w-24">Pág Início</th>
                          <th className="px-4 py-3 w-24">Pág Fim</th>
                          <th className="px-4 py-3 w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {chapters.map((ch, idx) => (
                          <tr key={ch.id} className="group hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-2 text-slate-400 font-mono text-xs">{idx + 1}</td>
                            <td className="px-4 py-2">
                              <input 
                                value={ch.title} 
                                onChange={(e) => updateChapter(ch.id, 'title', e.target.value)}
                                className="w-full bg-transparent border-none focus:ring-0 font-medium text-slate-700 p-0"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input 
                                type="number" 
                                value={ch.start} 
                                onChange={(e) => updateChapter(ch.id, 'start', parseInt(e.target.value))}
                                className="w-16 bg-slate-100 rounded border-none focus:ring-1 focus:ring-indigo-500 text-center py-1 text-slate-600 font-mono"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input 
                                type="number" 
                                value={ch.end} 
                                onChange={(e) => updateChapter(ch.id, 'end', parseInt(e.target.value))}
                                className="w-16 bg-slate-100 rounded border-none focus:ring-1 focus:ring-indigo-500 text-center py-1 text-slate-600 font-mono"
                              />
                            </td>
                            <td className="px-4 py-2 text-right">
                              <button onClick={() => removeChapter(ch.id)} className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                        {chapters.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-center py-10 text-slate-400">
                              Nenhuma seção definida. Adicione uma manualmente.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-between pt-4 mt-2">
                     <div className="text-xs text-slate-400 flex items-center">
                       <AlertCircle className="w-3 h-3 mr-1" /> Certifique-se que as páginas estão em ordem crescente.
                     </div>
                     <div className="flex gap-3">
                       <button onClick={() => setStep(1)} className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded-lg">Voltar</button>
                       <button 
                         onClick={() => setStep(3)} 
                         disabled={chapters.length === 0}
                         className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium shadow-md disabled:opacity-50"
                       >
                         Continuar
                       </button>
                     </div>
                  </div>
                </div>
              )}

              {/* STEP 3: AVAILABILITY & START DATE */}
              {step === 3 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300 max-w-xl mx-auto mt-6">
                  <div>
                    <h3 className="text-xl font-bold text-slate-800 mb-6 text-center">Planejamento de Estudos</h3>
                    
                    {/* START DATE SECTION */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm mb-6">
                        <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center">
                          <Calendar className="w-4 h-4 mr-2 text-indigo-600" />
                          Quando você quer começar?
                        </label>
                        <p className="text-xs text-slate-500 mb-3">Defina a data inicial para visualizar a organização no calendário.</p>
                        <input 
                           type="date" 
                           value={startDate}
                           onChange={(e) => setStartDate(e.target.value)}
                           className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 font-medium"
                        />
                    </div>

                    <label className="block text-sm font-bold text-slate-700 mb-2 text-center">Quanto tempo de estudo por dia?</label>
                    <p className="text-xs text-slate-500 mb-4 text-center">Isso define quantos capítulos cabem em um dia.</p>
                    
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      {[30, 60, 90, 120].map(m => (
                        <button 
                          key={m}
                          onClick={() => setDailyMinutes(m)}
                          className={`py-4 rounded-xl border-2 flex flex-col items-center transition-all ${dailyMinutes === m ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-md ring-1 ring-indigo-600' : 'border-slate-200 hover:border-indigo-300 hover:bg-white bg-white'}`}
                        >
                          <Clock className={`w-6 h-6 mb-1 ${dailyMinutes === m ? 'text-indigo-600' : 'text-slate-300'}`} />
                          <span className="font-bold">{m} min</span>
                        </button>
                      ))}
                    </div>
                    
                    <div className="flex justify-center items-center bg-white p-3 rounded-lg border border-slate-200">
                       <label className="text-sm font-medium text-slate-700 mr-3">Manual (min):</label>
                       <input type="number" value={dailyMinutes} onChange={e => setDailyMinutes(parseInt(e.target.value))} className="w-20 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-500 outline-none text-center font-bold" />
                    </div>
                  </div>

                  <div className="flex justify-between pt-4">
                    <button onClick={() => setStep(2)} className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded-lg">Voltar</button>
                    <button onClick={handleGeneratePlan} className="flex items-center px-8 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium shadow-md shadow-indigo-200">
                       <Wand2 className="w-4 h-4 mr-2" /> Gerar Cronograma
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4: PREVIEW */}
              {step === 4 && (
                <div className="space-y-4 animate-in slide-in-from-right duration-300 h-full flex flex-col">
                  <div className="text-center mb-4">
                    <div className="inline-flex items-center justify-center p-3 bg-green-100 rounded-full mb-2">
                      <CalendarCheck className="w-6 h-6 text-green-600" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">Plano Gerado com Sucesso!</h3>
                    <p className="text-slate-500 text-sm">Confira as datas estimadas. O plano começa em <span className="font-bold text-indigo-600">{new Date(startDate).toLocaleDateString('pt-BR')}</span>.</p>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 overflow-y-auto flex-1 p-0 shadow-sm">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-slate-500 sticky top-0">
                        <tr>
                           <th className="px-4 py-3">Data Prevista</th>
                           <th className="px-4 py-3">Atividade</th>
                           <th className="px-4 py-3 text-right">Duração</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {generatedPlan.map((seg, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                             <td className="px-4 py-3 font-mono text-indigo-600 font-medium">
                               {new Date(seg.dueDate).toLocaleDateString('pt-BR')}
                             </td>
                             <td className="px-4 py-3">
                               <p className="font-medium text-slate-800">{seg.title}</p>
                               <p className="text-xs text-slate-400">Pág {seg.startPage}-{seg.endPage}</p>
                             </td>
                             <td className="px-4 py-3 text-right text-slate-500">
                               ~{seg.durationMinutes} min
                             </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-end pt-4 gap-3">
                    <button onClick={() => setStep(3)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">Voltar</button>
                    <button onClick={handleConfirmPlan} className="flex items-center px-6 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium shadow-lg shadow-green-200 transform transition-transform hover:scale-105">
                      <Save className="w-4 h-4 mr-2" /> Confirmar e Salvar
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Main Library List */}
      <div className="space-y-4">
        {files.length === 0 && (
            <div className="text-center py-24 bg-white rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center">
              <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mb-6">
                <Book className="w-10 h-10 text-indigo-400" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Sua biblioteca está vazia</h3>
              <p className="text-slate-500 mb-8 max-w-sm mx-auto leading-relaxed">Importe PDFs do seu computador ou Google Drive.</p>
              
              <div className="flex gap-4">
                 <button 
                    onClick={openDrivePicker}
                    disabled={isDriveLoading}
                    className="inline-flex items-center px-6 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl transition-all font-medium"
                  >
                    {isDriveLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Cloud className="w-5 h-5 mr-2" />}
                    Importar do Drive
                  </button>

                  <button 
                    onClick={() => setIsWizardOpen(true)}
                    className="inline-flex items-center px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-all shadow-lg shadow-indigo-200 font-medium"
                  >
                    <Plus className="w-5 h-5 mr-2" /> Importar Local
                  </button>
              </div>
            </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {files.map(file => {
             const fileSegments = segments.filter(s => s.fileId === file.id);
             const completed = fileSegments.filter(s => s.isCompleted).length;
             const progress = Math.round((completed / fileSegments.length) * 100) || 0;
             const lastDueDate = fileSegments[fileSegments.length-1]?.dueDate;

             return (
               <div key={file.id} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow group cursor-pointer relative overflow-hidden">
                 <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-2 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100" title="Ver Detalhes">
                      <List className="w-5 h-5" />
                    </button>
                 </div>

                 <div className="flex justify-between items-start mb-4">
                   <div className="flex items-center gap-2">
                     <div className="bg-indigo-50 p-3 rounded-lg text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                       <Book className="w-6 h-6" />
                     </div>
                     {file.subject && (
                       <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md border border-slate-200">
                         {file.subject}
                       </span>
                     )}
                   </div>
                   <span className="bg-slate-100 text-slate-600 text-xs px-2 py-1 rounded-full font-medium">{progress}%</span>
                 </div>
                 <h3 className="font-bold text-lg text-slate-900 mb-1 group-hover:text-indigo-600 transition-colors truncate pr-8">{file.title}</h3>
                 <p className="text-sm text-slate-500 mb-4">{file.author || 'Autor Desconhecido'} • {file.pageCount} páginas</p>
                 
                 <div className="w-full bg-slate-100 rounded-full h-2 mb-4 overflow-hidden">
                   <div className="bg-indigo-600 h-2 rounded-full transition-all duration-1000 ease-out" style={{width: `${progress}%`}}></div>
                 </div>

                 <div className="flex justify-between text-xs font-medium text-slate-400 uppercase tracking-wide">
                   <span>{completed}/{fileSegments.length} Concluídos</span>
                   <span className="flex items-center"><CalendarCheck className="w-3 h-3 mr-1" /> Fim: {lastDueDate ? new Date(lastDueDate).toLocaleDateString('pt-BR') : '-'}</span>
                 </div>
               </div>
             )
          })}
        </div>
      </div>
    </div>
  );
};

export default Library;