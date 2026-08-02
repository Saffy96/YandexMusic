export type QuestionProgress = {
  questionId: string;
  correctAnswers: number;
  wrongAnswers: number;
  correctStreak: number;
  totalAnswers: number;
  isFavorite: boolean;
  isLearned: boolean;
  lastAnswerCorrect?: boolean;
  lastAnsweredAt?: string;
  nextReviewAt?: string;
  lastWrongAt?: string;
};

export type ExamAnswer = {
  questionId: string;
  selectedAnswerId: number | null;
  correctAnswerId: number;
  isCorrect: boolean;
};

export type ExamAttempt = {
  id?: number;
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
  correctAnswers: number;
  wrongAnswers: number;
  passed: boolean;
  answers: ExamAnswer[];
};

export type AppState = {
  key: string;
  value: unknown;
};

export type ActiveTicketSession = {
  mode: 'ticket';
  ticketNumber: number;
  questionIds: string[];
  answers: Record<string, number>;
  currentPosition: number;
  updatedAt: string;
};

export type ActiveExamSession = {
  mode: 'exam';
  startedAt: string;
  expiresAt: string;
  questionIds: string[];
  answers: Record<string, number>;
  currentPosition: number;
  remainingSeconds: number;
  updatedAt: string;
};

export type PracticeSource = 'mistakes' | 'favorites';

export type ActivePracticeSession = {
  mode: 'practice';
  source: PracticeSource;
  questionIds: string[];
  answers: Record<string, number>;
  currentPosition: number;
  updatedAt: string;
};

export type DailyActivity = {
  date: string;
  answers: number;
  correct: number;
};
