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

export type ExamStage = 'main' | 'additional' | 'completed';

export type ExamStatus =
  'in-progress' | 'additional-required' | 'passed' | 'failed';

export type ExamAnswer = {
  questionId: string;
  selectedAnswerId: number | null;
  correctAnswerId: number;
  isCorrect: boolean;
  blockNumber: number;
};

export type ExamAttempt = {
  id?: number;
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
  mainAnswers: ExamAnswer[];
  additionalAnswers: ExamAnswer[];
  mainWrongAnswers: number;
  additionalWrongAnswers: number;
  passed: boolean;
  failureReason?: string;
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
  stage: Exclude<ExamStage, 'completed'>;
  status: Extract<ExamStatus, 'in-progress' | 'additional-required'>;
  startedAt: string;
  stageStartedAt: string;
  expiresAt: string;
  mainQuestionIds: string[];
  additionalQuestionIds: string[];
  mainAnswers: Record<string, number>;
  additionalAnswers: Record<string, number>;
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
