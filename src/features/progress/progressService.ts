import { db } from '../../db/database';
import type {
  ActivePracticeSession,
  ActiveTicketSession,
  AnswerSource,
  PracticeSource,
  QuestionProgress,
} from '../../types/database';
import type { Question } from '../../types/question';
import type { DailyActivity } from '../../types/database';
import { calculateReviewUpdate } from '../../utils/spacedRepetition';

const ACTIVE_TICKET_KEY = 'activeTicketSession';
const ACTIVE_PRACTICE_KEY = 'activePracticeSession';

export async function recordQuestionAnswer(
  question: Question,
  selectedAnswerId: number,
  source: AnswerSource,
): Promise<QuestionProgress> {
  const previous = await db.questionProgress.get(question.id);
  const correct = selectedAnswerId === question.correctAnswerId;
  const now = new Date();
  const review = calculateReviewUpdate(previous, correct, now);
  const progress: QuestionProgress = {
    questionId: question.id,
    correctAnswers: (previous?.correctAnswers ?? 0) + (correct ? 1 : 0),
    wrongAnswers: (previous?.wrongAnswers ?? 0) + (correct ? 0 : 1),
    correctStreak: review.correctStreak,
    totalAnswers: (previous?.totalAnswers ?? 0) + 1,
    trainingCorrectAnswers:
      (previous?.trainingCorrectAnswers ?? 0) +
      (source === 'ticket' || source === 'training' ? Number(correct) : 0),
    trainingWrongAnswers:
      (previous?.trainingWrongAnswers ?? 0) +
      (source === 'ticket' || source === 'training' ? Number(!correct) : 0),
    examCorrectAnswers:
      (previous?.examCorrectAnswers ?? 0) +
      (source === 'exam-main' || source === 'exam-additional'
        ? Number(correct)
        : 0),
    examWrongAnswers:
      (previous?.examWrongAnswers ?? 0) +
      (source === 'exam-main' || source === 'exam-additional'
        ? Number(!correct)
        : 0),
    isFavorite: previous?.isFavorite ?? false,
    isLearned: review.isLearned,
    lastAnswerCorrect: correct,
    lastAnsweredAt: now.toISOString(),
    nextReviewAt: review.nextReviewAt,
    lastWrongAt: review.lastWrongAt,
  };
  await db.questionProgress.put(progress);
  await updateDailyActivity(now, correct);
  return progress;
}

export async function toggleFavorite(questionId: string): Promise<boolean> {
  const previous = await db.questionProgress.get(questionId);
  const isFavorite = !(previous?.isFavorite ?? false);
  await db.questionProgress.put({
    questionId,
    correctAnswers: previous?.correctAnswers ?? 0,
    wrongAnswers: previous?.wrongAnswers ?? 0,
    correctStreak: previous?.correctStreak ?? 0,
    totalAnswers: previous?.totalAnswers ?? 0,
    trainingCorrectAnswers: previous?.trainingCorrectAnswers ?? 0,
    trainingWrongAnswers: previous?.trainingWrongAnswers ?? 0,
    examCorrectAnswers: previous?.examCorrectAnswers ?? 0,
    examWrongAnswers: previous?.examWrongAnswers ?? 0,
    isFavorite,
    isLearned: previous?.isLearned ?? false,
    lastAnswerCorrect: previous?.lastAnswerCorrect,
    lastAnsweredAt: previous?.lastAnsweredAt,
    nextReviewAt: previous?.nextReviewAt,
    lastWrongAt: previous?.lastWrongAt,
  });
  return isFavorite;
}

export async function getFavoriteProgress(): Promise<QuestionProgress[]> {
  return (await db.questionProgress.toArray()).filter(
    (item) => item.isFavorite,
  );
}

export async function getMistakeProgress(
  corrected: boolean,
): Promise<QuestionProgress[]> {
  return (await db.questionProgress.toArray()).filter(
    (item) =>
      item.wrongAnswers > 0 &&
      (corrected ? item.correctStreak >= 3 : item.correctStreak < 3),
  );
}

async function updateDailyActivity(now: Date, correct: boolean): Promise<void> {
  const date = localDateKey(now);
  const key = `activity:${date}`;
  const state = await db.appState.get(key);
  const previous = isDailyActivity(state?.value)
    ? state.value
    : { date, answers: 0, correct: 0 };
  const activity: DailyActivity = {
    date,
    answers: previous.answers + 1,
    correct: previous.correct + (correct ? 1 : 0),
  };
  await db.appState.put({ key, value: activity });
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isDailyActivity(value: unknown): value is DailyActivity {
  if (typeof value !== 'object' || value === null) return false;
  const activity = value as Partial<DailyActivity>;
  return (
    typeof activity.date === 'string' &&
    typeof activity.answers === 'number' &&
    typeof activity.correct === 'number'
  );
}

export async function getProgressForQuestions(
  questionIds: string[],
): Promise<QuestionProgress[]> {
  const records = await db.questionProgress.bulkGet(questionIds);
  return records.filter(
    (record): record is QuestionProgress => record !== undefined,
  );
}

export async function saveActiveTicketSession(
  session: ActiveTicketSession,
): Promise<void> {
  await db.appState.put({ key: ACTIVE_TICKET_KEY, value: session });
}

export async function loadActiveTicketSession(): Promise<ActiveTicketSession | null> {
  const state = await db.appState.get(ACTIVE_TICKET_KEY);
  if (!state || !isActiveTicketSession(state.value)) return null;
  return state.value;
}

export async function clearActiveTicketSession(): Promise<void> {
  await db.appState.delete(ACTIVE_TICKET_KEY);
}

export async function saveActivePracticeSession(
  session: ActivePracticeSession,
): Promise<void> {
  await db.appState.put({ key: ACTIVE_PRACTICE_KEY, value: session });
}

export async function loadActivePracticeSession(): Promise<ActivePracticeSession | null> {
  const state = await db.appState.get(ACTIVE_PRACTICE_KEY);
  return state && isActivePracticeSession(state.value) ? state.value : null;
}

export async function clearActivePracticeSession(): Promise<void> {
  await db.appState.delete(ACTIVE_PRACTICE_KEY);
}

function isActiveTicketSession(value: unknown): value is ActiveTicketSession {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<ActiveTicketSession>;
  return (
    candidate.mode === 'ticket' &&
    typeof candidate.ticketNumber === 'number' &&
    Array.isArray(candidate.questionIds) &&
    typeof candidate.answers === 'object' &&
    candidate.answers !== null &&
    typeof candidate.currentPosition === 'number' &&
    typeof candidate.updatedAt === 'string'
  );
}

function isActivePracticeSession(
  value: unknown,
): value is ActivePracticeSession {
  if (typeof value !== 'object' || value === null) return false;
  const session = value as Partial<ActivePracticeSession>;
  return (
    session.mode === 'practice' &&
    isPracticeSource(session.source) &&
    Array.isArray(session.questionIds) &&
    typeof session.answers === 'object' &&
    session.answers !== null &&
    typeof session.currentPosition === 'number' &&
    typeof session.updatedAt === 'string'
  );
}

function isPracticeSource(value: unknown): value is PracticeSource {
  return (
    value === 'mistakes' ||
    value === 'favorites' ||
    value === 'daily' ||
    value === 'topic'
  );
}
