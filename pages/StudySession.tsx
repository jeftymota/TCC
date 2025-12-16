import React, { useState, useEffect, useRef } from 'react';
import { db } from '../lib/storage';
import { calculateSM2, getNextReviewDate } from '../lib/sm2';
import { loadPDFDocument, renderPDFPage } from '../lib/pdf';
import { StudySegment, StudyFile, ReviewLog } from '../types';
import { ChevronLeft, ChevronRight, Flag, ArrowLeft, Upload, Loader2, RefreshCw, AlertCircle, CalendarCheck, CheckCircle2, ArrowRight } from 'lucide-react';

interface StudySessionProps {
  segmentId: string;
  onExit: () => void;
}

const StudySession: React.FC<StudySessionProps> = ({ segmentId, onExit }) => {
  const [segment, setSegment] = useState<StudySegment | null>(null);
  const [file, setFile] = useState<StudyFile | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [startTime] = useState(Date.now());
  const [showGrading, setShowGrading] = useState(false);
  
  // New State for Feedback Screen
  const [sessionResult, setSessionResult] = useState<{
    grade: number;
    nextDate: string;
    intervalDiff: number;
    isCorrect: boolean;
    rescheduledDays?: number; // How many days we shifted future tasks
  } | null>(null);
  
  // PDF Rendering State
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [isPdfLoading, setIsPdfLoading] = useState(false);
  const [isFileMissing, setIsFileMissing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Initialize Segment and File
  useEffect(() => {
    const segs = db.getSegments();
    const foundSeg = segs.find(s => s.id === segmentId);
    if (foundSeg) {
      setSegment(foundSeg);
      setCurrentPage(foundSeg.startPage);
      
      const files = db.getFiles();
      const foundFile = files.find(f => f.id === foundSeg.fileId);
      setFile(foundFile || null);

      // Attempt to load the PDF from memory
      if (foundFile) {
        loadPdfFromMemory(foundFile.id);
      }
    }
  }, [segmentId]);

  const loadPdfFromMemory = async (fileId: string) => {
    const blob = db.getFileBlob(fileId);
    if (!blob) {
      setIsFileMissing(true);
      return;
    }

    setIsPdfLoading(true);
    setIsFileMissing(false);
    try {
      const doc = await loadPDFDocument(blob);
      setPdfDoc(doc);
    } catch (e) {
      console.error('Failed to load PDF', e);
      setIsFileMissing(true);
    } finally {
      setIsPdfLoading(false);
    }
  };

  // Re-upload Handler
  const handleReupload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && file) {
      const uploadedFile = e.target.files[0];
      // Update memory registry
      db.registerFile(file.id, uploadedFile);
      loadPdfFromMemory(file.id);
    }
  };

  // Render Page Effect
  useEffect(() => {
    if (pdfDoc && canvasRef.current && currentPage > 0) {
      renderPDFPage(pdfDoc, currentPage, canvasRef.current);
    }
  }, [pdfDoc, currentPage]);

  const handleFinish = (grade: 0 | 1 | 2 | 3 | 4 | 5) => {
    if (!segment) return;

    const timeSpent = Math.floor((Date.now() - startTime) / 1000);
    const today = new Date().toISOString().split('T')[0];
    
    // --- 1. Rescheduling Logic (Cascade Shift) ---
    // If this is the FIRST time studying this segment (repetition === 0),
    // and we are NOT on the scheduled due date, shift future "New Study" segments.
    let rescheduledDays = 0;
    
    if (segment.repetition === 0) {
      const due = new Date(segment.dueDate);
      const actual = new Date();
      // Reset hours to compare pure dates
      due.setHours(0,0,0,0);
      actual.setHours(0,0,0,0);
      
      const diffTime = actual.getTime() - due.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      // If there is a difference (Late or Early), shift future segments
      if (diffDays !== 0) {
        const allSegments = db.getSegments();
        // Find other PENDING segments for this file that are NOT reviews (repetition === 0)
        // We also only want to shift segments that are "after" this one in the sequence.
        // Assuming segments with higher page numbers are "after".
        const segmentsToShift = allSegments.filter(s => 
          s.fileId === segment.fileId && 
          !s.isCompleted && 
          s.repetition === 0 &&
          s.id !== segment.id &&
          s.startPage > segment.startPage
        );

        if (segmentsToShift.length > 0) {
           segmentsToShift.forEach(s => {
             const originalDue = new Date(s.dueDate);
             originalDue.setDate(originalDue.getDate() + diffDays);
             // Update dueDate
             s.dueDate = originalDue.toISOString().split('T')[0];
             db.updateSegment(s);
           });
           rescheduledDays = diffDays;
        }
      }
    }

    // --- 2. Calculate SM-2 ---
    const sm2Result = calculateSM2({
      quality: grade,
      repetitions: segment.repetition,
      easeFactor: segment.easeFactor,
      interval: segment.interval
    });

    const nextReviewDateStr = getNextReviewDate(sm2Result.interval);

    // --- 3. Update Segment ---
    const updatedSegment: StudySegment = {
      ...segment,
      repetition: sm2Result.repetitions,
      easeFactor: sm2Result.easeFactor,
      interval: sm2Result.interval,
      nextReviewDate: nextReviewDateStr,
      isCompleted: true,
      completedAt: new Date().toISOString()
    };
    db.updateSegment(updatedSegment);

    // --- 4. Log Review ---
    const log: ReviewLog = {
      id: Math.random().toString(36).substr(2, 9),
      segmentId: segment.id,
      reviewedAt: new Date().toISOString(),
      grade,
      timeSpentSeconds: timeSpent
    };
    db.addLog(log);

    // --- 5. Show Feedback ---
    setSessionResult({
      grade,
      nextDate: nextReviewDateStr,
      intervalDiff: sm2Result.interval,
      isCorrect: grade >= 3,
      rescheduledDays
    });
  };

  if (!segment || !file) return <div className="p-10 text-center">Carregando sessão...</div>;

  // --- RESULT FEEDBACK SCREEN ---
  if (sessionResult) {
    return (
      <div className="fixed inset-0 bg-slate-900 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300">
         <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className={`p-8 flex flex-col items-center text-center ${sessionResult.isCorrect ? 'bg-green-50' : 'bg-amber-50'}`}>
               <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 shadow-lg ${sessionResult.isCorrect ? 'bg-green-500 text-white' : 'bg-amber-500 text-white'}`}>
                 {sessionResult.isCorrect ? <CheckCircle2 className="w-10 h-10" /> : <RefreshCw className="w-10 h-10" />}
               </div>
               <h2 className="text-2xl font-bold text-slate-800 mb-2">
                 {sessionResult.isCorrect ? 'Ótimo Trabalho!' : 'Revisão Necessária'}
               </h2>
               <p className="text-slate-500">
                 {sessionResult.isCorrect 
                   ? 'Você demonstrou domínio sobre este conteúdo.' 
                   : 'Não se preocupe. O esquecimento faz parte do aprendizado.'}
               </p>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                 <div className="flex items-center text-slate-600">
                   <CalendarCheck className="w-5 h-5 mr-3 text-indigo-500" />
                   <span className="font-medium">Próxima Revisão</span>
                 </div>
                 <div className="text-right">
                    <div className="font-bold text-slate-800">{new Date(sessionResult.nextDate).toLocaleDateString('pt-BR')}</div>
                    <div className="text-xs text-slate-400 font-bold uppercase">
                      {sessionResult.intervalDiff === 1 ? 'Amanhã' : `Em ${sessionResult.intervalDiff} dias`}
                    </div>
                 </div>
              </div>
              
              {sessionResult.rescheduledDays !== 0 && sessionResult.rescheduledDays !== undefined && (
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 flex items-start text-sm">
                   <div className="bg-blue-200 p-1 rounded-full mr-3 text-blue-700">
                     <ArrowRight className="w-4 h-4" />
                   </div>
                   <div>
                     <p className="font-bold text-blue-800">Cronograma Ajustado</p>
                     <p className="text-blue-600 mt-1">
                       Como a tarefa foi feita {sessionResult.rescheduledDays > 0 ? `${sessionResult.rescheduledDays} dias depois` : `${Math.abs(sessionResult.rescheduledDays)} dias antes`} do previsto, reajustamos automaticamente as datas futuras deste livro.
                     </p>
                   </div>
                </div>
              )}

              <div className="text-xs text-center text-slate-400 px-4">
                O algoritmo agendou este conteúdo para o momento ideal de revisão para maximizar sua retenção.
              </div>

              <button 
                onClick={onExit}
                className="w-full py-3.5 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg flex items-center justify-center group"
              >
                Voltar ao Painel <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
         </div>
      </div>
    );
  }

  // --- STANDARD STUDY UI ---
  return (
    <div className="fixed inset-0 bg-slate-900 z-[100] flex flex-col text-white">
      {/* Top Bar */}
      <div className="h-14 border-b border-slate-700 bg-slate-800 flex items-center justify-between px-4">
        <div className="flex items-center">
          <button onClick={onExit} className="p-2 hover:bg-slate-700 rounded-full mr-2 text-slate-300">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-sm font-bold text-white leading-none">{segment.title}</h2>
            <p className="text-xs text-slate-400 mt-1">{file.title} • Páginas {segment.startPage}-{segment.endPage}</p>
          </div>
        </div>
        <div className="text-xs font-mono bg-slate-900 px-2 py-1 rounded text-slate-400">
           Pág {currentPage} / {file.pageCount}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex bg-slate-200 text-slate-800 overflow-hidden relative">
         <div ref={containerRef} className="flex-1 flex items-start justify-center p-4 overflow-y-auto">
            
            {/* PDF Canvas Container */}
            <div className="bg-white shadow-2xl min-h-[80vh] w-full max-w-4xl relative">
              
              {isPdfLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-white z-10">
                  <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                </div>
              )}

              {isFileMissing && !isPdfLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 z-10 p-6 text-center">
                   <AlertCircle className="w-12 h-12 text-slate-400 mb-4" />
                   <h3 className="text-lg font-bold text-slate-800 mb-2">Arquivo PDF Ausente</h3>
                   <p className="text-slate-500 mb-6 max-w-md">
                     Como esta é uma demonstração web, a referência ao arquivo foi perdida ao recarregar a página. Por favor, selecione o arquivo novamente.
                   </p>
                   <label className="cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-medium shadow-md transition-colors flex items-center">
                     <Upload className="w-5 h-5 mr-2" />
                     Reabrir "{file.fileName}"
                     <input type="file" accept="application/pdf" className="hidden" onChange={handleReupload} />
                   </label>
                </div>
              )}

              {/* The Actual PDF Canvas */}
              {!isFileMissing && (
                <canvas ref={canvasRef} className="w-full h-auto block" />
              )}
            </div>
         </div>

         {/* Navigation Controls */}
         <button 
            disabled={currentPage <= 1 || isFileMissing}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-black/50 hover:bg-black/70 text-white rounded-full backdrop-blur-sm disabled:opacity-0 transition-opacity"
         >
           <ChevronLeft className="w-6 h-6" />
         </button>
         <button 
            disabled={currentPage >= file.pageCount || isFileMissing}
            onClick={() => setCurrentPage(p => Math.min(file.pageCount, p + 1))}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-black/50 hover:bg-black/70 text-white rounded-full backdrop-blur-sm disabled:opacity-0 transition-opacity"
         >
           <ChevronRight className="w-6 h-6" />
         </button>
      </div>

      {/* Bottom Grading Bar */}
      <div className="bg-slate-800 border-t border-slate-700 p-4">
         {!showGrading ? (
           <div className="flex justify-center">
             <button 
               onClick={() => setShowGrading(true)}
               className="px-8 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg shadow-lg transition-transform active:scale-95 flex items-center"
             >
               <Flag className="w-5 h-5 mr-2" /> Concluir Sessão
             </button>
           </div>
         ) : (
           <div className="flex flex-col items-center animate-slide-up">
             <p className="text-slate-400 text-sm mb-3">Como foi estudar este conteúdo?</p>
             <div className="flex gap-2 w-full max-w-2xl">
               <GradeButton grade={1} label="Errei" color="bg-red-600" onClick={() => handleFinish(1)} />
               <GradeButton grade={2} label="Difícil" color="bg-orange-600" onClick={() => handleFinish(2)} />
               <GradeButton grade={3} label="Bom" color="bg-yellow-600" onClick={() => handleFinish(3)} />
               <GradeButton grade={4} label="Fácil" color="bg-green-600" onClick={() => handleFinish(4)} />
               <GradeButton grade={5} label="Muito Fácil" color="bg-blue-600" onClick={() => handleFinish(5)} />
             </div>
           </div>
         )}
      </div>
    </div>
  );
};

const GradeButton: React.FC<{ grade: number, label: string, color: string, onClick: () => void }> = ({ grade, label, color, onClick }) => (
  <button 
    onClick={onClick}
    className={`${color} hover:brightness-110 flex-1 py-3 rounded-lg flex flex-col items-center justify-center transition-transform hover:-translate-y-1 active:scale-95`}
  >
    <span className="text-white font-bold">{grade}</span>
    <span className="text-white/80 text-xs uppercase tracking-wide mt-1">{label}</span>
  </button>
);

export default StudySession;