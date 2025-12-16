import { StudySegment, StudyFile } from '../types';
import { v4 as uuidv4 } from 'uuid';

// Mock function to simulate reading a PDF and extracting the Table of Contents
// In a real SQLite/Electron app, this would use a library like 'pdf-lib' or 'pdf.js'
export const mockParsePDFTableOfContents = async (fileName: string, totalPages: number): Promise<{title: string, start: number, end: number}[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      // Simulate different structures based on page count
      const chapters = [];
      const avgChapterLen = Math.floor(totalPages / 10);
      let currentPage = 1;

      for (let i = 1; i <= 10; i++) {
        const end = Math.min(currentPage + avgChapterLen - 1, totalPages);
        chapters.push({
          title: `Chapter ${i}: ${getMockChapterName(i)}`,
          start: currentPage,
          end: end
        });
        currentPage = end + 1;
        if (currentPage > totalPages) break;
      }
      resolve(chapters);
    }, 1500); // Fake processing delay
  });
};

const getMockChapterName = (index: number) => {
  const names = [
    "Introduction & Basics",
    "Core Concepts",
    "Advanced Structures",
    "Memory Management",
    "Algorithms in Depth",
    "System Architecture",
    "Network Protocols",
    "Database Design",
    "Security Fundamentals",
    "Conclusion & Review"
  ];
  return names[index - 1] || "Supplementary Material";
};

// Scheduler Logic
export const generateSchedule = (
  fileId: string,
  chapters: {title: string, start: number, end: number}[],
  minutesPerDay: number,
  readingSpeedMinutesPerPage: number = 3, // Avg 3 mins per page
  startDateStr?: string // New parameter: Optional Start Date (YYYY-MM-DD)
): StudySegment[] => {
  const segments: StudySegment[] = [];
  
  let currentDate: Date;

  if (startDateStr) {
    // FIX: Parse explicitly as Local Time to avoid UTC Timezone shifts (Day -1 bug)
    // "2024-03-11" -> parts [2024, 03, 11]
    const parts = startDateStr.split('-').map(Number);
    // new Date(year, monthIndex, day) creates a date in Local Time
    // Note: Month is 0-indexed in JS (0 = Jan, 2 = Mar)
    currentDate = new Date(parts[0], parts[1] - 1, parts[2]);
  } else {
    currentDate = new Date();
  }
  
  // Normalize to midnight
  currentDate.setHours(0,0,0,0);

  let minutesScheduledForDate = 0;

  chapters.forEach(chapter => {
    const pages = chapter.end - chapter.start + 1;
    const estimatedMinutes = pages * readingSpeedMinutesPerPage;
    
    // If adding this chapter exceeds daily limit significantly, push to next day
    // But if it's the first item of the day, we must add it.
    if (minutesScheduledForDate > 0 && (minutesScheduledForDate + estimatedMinutes) > minutesPerDay) {
      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);
      minutesScheduledForDate = 0;
    }

    // Format YYYY-MM-DD manually to avoid timezone issues
    const year = currentDate.getFullYear();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const day = String(currentDate.getDate()).padStart(2, '0');
    const dueDateStr = `${year}-${month}-${day}`;

    segments.push({
      id: Math.random().toString(36).substr(2, 9),
      fileId,
      title: chapter.title,
      description: `Read pages ${chapter.start} to ${chapter.end}`,
      startPage: chapter.start,
      endPage: chapter.end,
      priority: 3,
      durationMinutes: estimatedMinutes,
      dueDate: dueDateStr,
      isCompleted: false,
      interval: 1,
      repetition: 0,
      easeFactor: 2.5,
      tags: []
    });

    minutesScheduledForDate += estimatedMinutes;
  });

  return segments;
};