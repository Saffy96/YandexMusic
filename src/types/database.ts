export type QuestionProgress = {
  questionId: string;
  correctAnswers: number;
  wrongAnswers: number;
  correctStreak: number;
  totalAnswers: number;
  trainingCorrectAnswers: number;
  trainingWrongAnswers: number;
  examCorrectAnswers: number;
  examWrongAnswers: number;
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

export type ExamFailureReason =
  'three-or-more-errors' | 'two-errors-in-one-block' | 'additional-error';

export type ExamFinishReason =
  'all-answered' | 'user-finished' | 'timer-expired' | 'automatic-failure';

export type AnswerSource =
  'ticket' | 'training' | 'exam-main' | 'exam-additional';

export type ExamAnswer = {
  questionId: string;
  selectedAnswerId: number | null;
  correctAnswerId: number;
  isCorrect: boolean;
  blockNumber: number;
};

export type ExamAttempt = {
  id?: number;
  sessionId: string;
  startedAt: string;
  finishedAt: string;
  mainDurationSeconds: number;
  additionalDurationSeconds: number;
  totalDurationSeconds: number;
  mainAnswers: ExamAnswer[];
  additionalAnswers: ExamAnswer[];
  mainWrongAnswers: number;
  additionalWrongAnswers: number;
  passed: boolean;
  failureReason?: ExamFailureReason;
  finishReason: ExamFinishReason;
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
  sessionId: string;
  mode: 'exam';
  stage: Exclude<ExamStage, 'completed'>;
  status: Extract<ExamStatus, 'in-progress' | 'additional-required'>;
  startedAt: string;
  stageStartedAt: string;
  mainFinishedAt?: string;
  expiresAt: string;
  mainQuestionIds: string[];
  additionalQuestionIds: string[];
  mainAnswers: Record<string, number>;
  additionalAnswers: Record<string, number>;
  currentPosition: number;
  remainingSeconds: number;
  additionalSelectionMode?: 'topic' | 'block-fallback';
  requestedTopics?: string[];
  updatedAt: string;
};

export type PracticeSource = 'mistakes' | 'favorites' | 'daily' | 'topic';

export type DailyQuestionReason =
  'mistake' | 'due-review' | 'weak-topic' | 'new-question';

export type ActivePracticeSession = {
  mode: 'practice';
  source: PracticeSource;
  questionIds: string[];
  answers: Record<string, number>;
  currentPosition: number;
  updatedAt: string;
};

export type DailyTrainingPlan = {
  date: string;
  questionIds: string[];
  reasons: Record<string, DailyQuestionReason>;
  createdAt: string;
};

export type ActiveMarathonSession = {
  mode: 'marathon';
  questionIds: string[];
  currentPosition: number;
  answers: Record<string, number>;
  startedAt: string;
  updatedAt: string;
};

export type DailyActivity = {
  date: string;
  answers: number;
  correct: number;
};
