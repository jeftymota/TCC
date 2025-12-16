// Wrapper around PDF.js global
// We assume pdfjsLib is loaded via CDN in index.html

export interface PDFChapter {
  title: string;
  pageNumber: number;
}

export interface PDFInfo {
  pageCount: number;
  chapters: PDFChapter[];
}

export const loadPDFDocument = async (file: File): Promise<any> => {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = (window as any).pdfjsLib.getDocument({ data: arrayBuffer });
  return loadingTask.promise;
};

// Heuristic function to scan text if outlines are missing
export const scanTextForChapters = async (pdf: any, pageCount: number): Promise<PDFChapter[]> => {
  const chapters: PDFChapter[] = [];
  
  // Patterns to look for (PT-BR and English common headers)
  // Regex looks for: Start of line, Optional 'Chapter/Capitulo/Unidade/Modulo' word, Number, Colon or Space, Title
  const headerPatterns = [
    /^(?:Capítulo|Chapter|Unidade|Unit|Módulo|Module|Part|Parte)\s+(\d+|[IVX]+)(?:[:\.-]|\s+)(.+)$/i, // Matches "Capítulo 1: Introdução"
    /^(?:Introdução|Introduction|Conclusão|Conclusion|Sumário|Índice|Index|Prefácio|Preface)$/i, // Matches specific keywords
    /^(\d+)\.\s+(.+)$/ // Matches "1. Introduction" (Simple numeric)
  ];

  // Limit scan to avoid freezing browser on huge docs. 
  // We scan first 30 pages (for TOC) and then every page looking for headers? 
  // Scanning every page text is expensive. Let's do a best effort scan.
  const limit = Math.min(pageCount, 100); // Scan first 100 pages for demo purposes

  for (let i = 1; i <= limit; i++) {
    try {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      
      // Combine text items that are on the same line (approx Y coordinate)
      // This is a simplified approach. 
      const lines: string[] = [];
      let currentLineY = -1;
      let currentLineText = "";

      for (const item of textContent.items) {
        // item.transform[5] is the Y position usually
        const y = Math.round(item.transform[5]);
        
        if (currentLineY === -1) currentLineY = y;
        
        if (Math.abs(y - currentLineY) < 5) {
          currentLineText += item.str + " ";
        } else {
          if (currentLineText.trim().length > 0) lines.push(currentLineText.trim());
          currentLineText = item.str + " ";
          currentLineY = y;
        }
      }
      if (currentLineText.trim().length > 0) lines.push(currentLineText.trim());

      // Check lines against patterns
      for (const line of lines) {
        // Heuristic: Headers are usually short (< 80 chars)
        if (line.length > 80) continue;

        for (const pattern of headerPatterns) {
          if (pattern.test(line)) {
            // Check if we already have this page or very close to it
            const lastChapter = chapters[chapters.length - 1];
            if (!lastChapter || lastChapter.pageNumber !== i) {
               // Clean title
               let title = line;
               // If it's all caps, maybe convert to Title Case? optional.
               chapters.push({ title: title, pageNumber: i });
            }
            break; // Found a header on this line, stop checking patterns
          }
        }
      }

    } catch (e) {
      console.warn(`Error scanning page ${i}`, e);
    }
  }

  return chapters;
};

export const extractPDFStructure = async (file: File): Promise<PDFInfo> => {
  const pdf = await loadPDFDocument(file);
  const pageCount = pdf.numPages;
  const outline = await pdf.getOutline();

  let chapters: PDFChapter[] = [];

  if (outline && outline.length > 0) {
    // 1. Priority: Use Official Outline (Bookmarks)
    for (const item of outline) {
      let pageNumber = 1;
      try {
        if (typeof item.dest === 'string') {
          const dest = await pdf.getDestination(item.dest);
          const ref = dest[0];
          const pageIndex = await pdf.getPageIndex(ref);
          pageNumber = pageIndex + 1;
        } else if (Array.isArray(item.dest)) {
          const ref = item.dest[0];
          const pageIndex = await pdf.getPageIndex(ref);
          pageNumber = pageIndex + 1;
        }
        chapters.push({ title: item.title, pageNumber: pageNumber });
      } catch (e) {
        console.warn('Could not resolve PDF destination', e);
      }
    }
  } 
  
  // 2. Fallback: Intelligent Text Scan
  if (chapters.length === 0) {
    console.log("No outline found. Starting intelligent text scan...");
    const scannedChapters = await scanTextForChapters(pdf, pageCount);
    if (scannedChapters.length > 0) {
      chapters = scannedChapters;
    }
  }

  return { pageCount, chapters };
};

export const renderPDFPage = async (pdf: any, pageNumber: number, canvas: HTMLCanvasElement) => {
  const page = await pdf.getPage(pageNumber);
  
  const containerWidth = canvas.parentElement?.clientWidth || 800;
  const viewportUnscaled = page.getViewport({ scale: 1 });
  const scale = (containerWidth - 40) / viewportUnscaled.width; 
  
  const viewport = page.getViewport({ scale });

  canvas.height = viewport.height;
  canvas.width = viewport.width;

  const renderContext = {
    canvasContext: canvas.getContext('2d'),
    viewport: viewport,
  };
  
  await page.render(renderContext).promise;
};