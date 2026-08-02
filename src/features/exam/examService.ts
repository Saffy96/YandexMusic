import { db } from '../../db/database';
import type { ActiveExamSession, ExamAttempt } from '../../types/database';
import type { Question } from '../../types/question';
import { calculateExamResult } from '../../utils/exam';
import { recordQuestionAnswer } from '../progress/progressService';

const ACTIVE_EXAM_KEY = 'activeExamSession';
const MAX_RESTORE_AGE_MS = 60 * 60 * 1000;

export async function saveExamSession(
  session: ActiveExamSession,
): Promise<void> {
  await db.appState.put({ key: ACTIVE_EXAM_KEY, value: session });
}

export async function loadExamSession(): Promise<ActiveExamSession | null> {
  const state = await db.appState.get(ACTIVE_EXAM_KEY);
  if (!state || !isExamSession(state.value)) return null;
  const age = Date.now() - new Date(state.value.startedAt).getTime();
  if (age > MAX_RESTORE_AGE_MS || age < 0) {
    await clearExamSession();
    return null;
  }
  return state.value;
}

export async function clearExamSession(): Promise<void> {
  await db.appState.delete(ACTIVE_EXAM_KEY);
}

export async function finishExamSession(
  session: ActiveExamSession,
  questions: Question[],
  finishedAt = new Date(),
): Promise<number> {
  const result = calculateExamResult(questions, session.answers);
  const durationSeconds = Math.min(
    20 * 60,
    Math.max(
      0,
      Math.round(
        (finishedAt.getTime() - new Date(session.startedAt).getTime()) / 1000,
      ),
    ),
  );
  const attempt: ExamAttempt = {
    startedAt: session.startedAt,
    finishedAt: finishedAt.toISOString(),
    durationSeconds,
    ...result,
  };
  const id = await db.transaction(
    'rw',
    db.examAttempts,
    db.appState,
    db.questionProgress,
    async () => {
      for (const answer of result.answers) {
        const question = questions.find(
          (item) => item.id === answer.questionId,
        );
        if (question && answer.selectedAnswerId !== null) {
          await recordQuestionAnswer(question, answer.selectedAnswerId);
        }
      }
      const attemptId = await db.examAttempts.add(attempt);
      await db.appState.delete(ACTIVE_EXAM_KEY);
      return attemptId;
    },
  );
  if (id === undefined) {
    throw new Error('IndexedDB не вернула ID экзаменационной попытки');
  }
  return id;
}

export async function getExamAttempt(
  id: number,
): Promise<ExamAttempt | undefined> {
  return db.examAttempts.get(id);
}

export async function getRecentExamAttempts(limit = 5): Promise<ExamAttempt[]> {
  return db.examAttempts.orderBy('startedAt').reverse().limit(limit).toArray();
}

function isExamSession(value: unknown): value is ActiveExamSession {
  if (typeof value !== 'object' || value === null) return false;
  const session = value as Partial<ActiveExamSession>;
  return (
    session.mode === 'exam' &&
    typeof session.startedAt === 'string' &&
    typeof session.expiresAt === 'string' &&
    Array.isArray(session.questionIds) &&
    session.questionIds.length === 20 &&
    typeof session.answers === 'object' &&
    session.answers !== null &&
    typeof session.currentPosition === 'number' &&
    typeof session.remainingSeconds === 'number'
  );
}
