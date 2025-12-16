/**
 * SuperMemo-2 (SM-2) Algorithm Implementation
 * 
 * Inputs:
 * - quality: 0-5 grade from user
 * - repetitions: n-th consecutive correct answer
 * - easeFactor: easiness of item (min 1.3)
 * - interval: previous interval in days
 * 
 * Returns:
 * - updated repetitions, easeFactor, and interval
 */

interface SM2Input {
  quality: number; // 0-5
  repetitions: number;
  easeFactor: number;
  interval: number;
}

interface SM2Output {
  repetitions: number;
  easeFactor: number;
  interval: number;
}

export const calculateSM2 = ({ quality, repetitions, easeFactor, interval }: SM2Input): SM2Output => {
  let nextInterval: number;
  let nextRepetitions: number;
  let nextEaseFactor: number;

  if (quality >= 3) {
    // Correct response logic
    if (repetitions === 0) {
      nextInterval = 1;
    } else if (repetitions === 1) {
      nextInterval = 6;
    } else {
      nextInterval = Math.ceil(interval * easeFactor);
    }
    nextRepetitions = repetitions + 1;
    
    // Calculate new Ease Factor
    // EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    nextEaseFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  } else {
    // Incorrect response logic (reset)
    nextInterval = 1;
    nextRepetitions = 0;
    nextEaseFactor = easeFactor; // Keep previous EF usually, or strict SM-2 keeps it same
  }

  // EF cannot go below 1.3
  if (nextEaseFactor < 1.3) {
    nextEaseFactor = 1.3;
  }

  return {
    interval: nextInterval,
    repetitions: nextRepetitions,
    easeFactor: nextEaseFactor,
  };
};

export const getNextReviewDate = (intervalDays: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + intervalDays);
  return date.toISOString().split('T')[0];
};

export const isDue = (dateString: string): boolean => {
  const today = new Date().toISOString().split('T')[0];
  return dateString <= today;
};