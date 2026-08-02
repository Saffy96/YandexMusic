import { db } from '../../db/database';
import type {
  DailyActivity,
  ExamAttempt,
  QuestionProgress,
} from '../../types/database';
import type { Question } from '../../types/question';

export type ActivityPoint = { date: string; answers: number; correct: number };
export type GroupStatistic = {
  label: string;
  answered: number;
  accuracy: number;
};

export type AppStatistics = {
  totalAnswers: number;
  correctAnswers: number;
  accuracy: number;
  studiedQuestions: number;
  learnedQuestions: number;
  currentMistakes: number;
  correctedMistakes: number;
  favorites: number;
  passedExams: number;
  failedExams: number;
  averageExamResult: number;
  averageExamSeconds: number;
  bestExamResult: number;
  activity: ActivityPoint[];
  tickets: GroupStatistic[];
  topics: GroupStatistic[];
};

export type QuestionProgressSummary = Pick<
  AppStatistics,
  | 'totalAnswers'
  | 'correctAnswers'
  | 'accuracy'
  | 'studiedQuestions'
  | 'learnedQuestions'
  | 'currentMistakes'
  | 'correctedMistakes'
>;

export function summarizeQuestionProgress(
  progress: QuestionProgress[],
): QuestionProgressSummary {
  const totalAnswers = sum(progress.map((item) => item.totalAnswers));
  const correctAnswers = sum(progress.map((item) => item.correctAnswers));

  return {
    totalAnswers,
    correctAnswers,
    accuracy: percentage(correctAnswers, totalAnswers),
    studiedQuestions: progress.filter((item) => item.totalAnswers > 0).length,
    learnedQuestions: progress.filter((item) => item.isLearned).length,
    currentMistakes: progress.filter(
      (item) => item.wrongAnswers > 0 && item.correctStreak < 3,
    ).length,
    correctedMistakes: progress.filter(
      (item) => item.wrongAnswers > 0 && item.correctStreak >= 3,
    ).length,
  };
}

export async function getAppStatistics(
  questions: Question[],
): Promise<AppStatistics> {
  const [progress, attempts, activityStates] = await Promise.all([
    db.questionProgress.toArray(),
    db.examAttempts.toArray(),
    db.appState.filter((state) => state.key.startsWith('activity:')).toArray(),
  ]);
  const progressSummary = summarizeQuestionProgress(progress);
  return {
    ...progressSummary,
    favorites: progress.filter((item) => item.isFavorite).length,
    passedExams: attempts.filter((attempt) => attempt.passed).length,
    failedExams: attempts.filter((attempt) => !attempt.passed).length,
    averageExamResult: average(attempts.map(mainCorrectAnswers)),
    averageExamSeconds: average(
      attempts.map((attempt) => attempt.totalDurationSeconds),
    ),
    bestExamResult: attempts.length
      ? Math.max(...attempts.map(mainCorrectAnswers))
      : 0,
    activity: buildActivity(
      activityStates.flatMap((state) =>
        isDailyActivity(state.value) ? [state.value] : [],
      ),
    ),
    tickets: buildTicketStatistics(questions, progress),
    topics: buildTopicStatistics(questions, progress),
  };
}

function buildTicketStatistics(
  questions: Question[],
  progress: QuestionProgress[],
): GroupStatistic[] {
  const byId = new Map(progress.map((item) => [item.questionId, item]));
  return Array.from({ length: 40 }, (_, index) => {
    const records = questions
      .filter((question) => question.ticketNumber === index + 1)
      .flatMap((question) => byId.get(question.id) ?? []);
    const answers = sum(records.map((item) => item.totalAnswers));
    return {
      label: `Билет ${index + 1}`,
      answered: records.filter((item) => item.totalAnswers > 0).length,
      accuracy: percentage(
        sum(records.map((item) => item.correctAnswers)),
        answers,
      ),
    };
  });
}

function buildTopicStatistics(
  questions: Question[],
  progress: QuestionProgress[],
): GroupStatistic[] {
  const byId = new Map(progress.map((item) => [item.questionId, item]));
  const groups = new Map<string, QuestionProgress[]>();
  for (const question of questions) {
    const item = byId.get(question.id);
    if (!item || item.totalAnswers === 0) continue;
    for (const topic of question.topics) {
      groups.set(topic, [...(groups.get(topic) ?? []), item]);
    }
  }
  return [...groups.entries()]
    .map(([label, records]) => ({
      label,
      answered: new Set(records.map((item) => item.questionId)).size,
      accuracy: percentage(
        sum(records.map((item) => item.correctAnswers)),
        sum(records.map((item) => item.totalAnswers)),
      ),
    }))
    .sort((left, right) => right.answered - left.answered)
    .slice(0, 12);
}

function buildActivity(records: DailyActivity[]): ActivityPoint[] {
  const byDate = new Map(records.map((item) => [item.date, item]));
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (6 - offset));
    const key = dateKey(date);
    const activity = byDate.get(key);
    return {
      date: key,
      answers: activity?.answers ?? 0,
      correct: activity?.correct ?? 0,
    };
  });
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function isDailyActivity(value: unknown): value is DailyActivity {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Partial<DailyActivity>;
  return (
    typeof item.date === 'string' &&
    typeof item.answers === 'number' &&
    typeof item.correct === 'number'
  );
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function average(values: number[]): number {
  return values.length ? Math.round(sum(values) / values.length) : 0;
}

function percentage(part: number, total: number): number {
  return total ? Math.round((part / total) * 100) : 0;
}

export function calculateExamSummary(attempts: ExamAttempt[]) {
  return {
    passed: attempts.filter((attempt) => attempt.passed).length,
    failed: attempts.filter((attempt) => !attempt.passed).length,
    averageResult: average(attempts.map(mainCorrectAnswers)),
    averageSeconds: average(
      attempts.map((attempt) => attempt.totalDurationSeconds),
    ),
  };
}

function mainCorrectAnswers(attempt: ExamAttempt): number {
  return attempt.mainAnswers.filter((answer) => answer.isCorrect).length;
}
