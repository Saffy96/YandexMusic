import { db } from '../../db/database';
import type { ActiveExamSession, ExamAttempt } from '../../types/database';
import type { Question } from '../../types/question';
import { buildExamAnswers } from '../../utils/exam';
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
  if (!state) return null;
  if (!isExamSession(state.value)) {
    await clearExamSession();
    return null;
  }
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
  allQuestions: Question[],
  passed: boolean,
  failureReason?: string,
  includeUnanswered = true,
  finishedAt = new Date(),
): Promise<number> {
  const questionsById = new Map(
    allQuestions.map((question) => [question.id, question]),
  );
  const mainQuestions = session.mainQuestionIds.flatMap(
    (id) => questionsById.get(id) ?? [],
  );
  const additionalQuestions = session.additionalQuestionIds.flatMap(
    (id) => questionsById.get(id) ?? [],
  );
  if (mainQuestions.length !== session.mainQuestionIds.length) {
    throw new Error('Не удалось восстановить вопросы основной части экзамена');
  }
  if (additionalQuestions.length !== session.additionalQuestionIds.length) {
    throw new Error('Не удалось восстановить дополнительные вопросы экзамена');
  }
  const allMainAnswers = buildExamAnswers(mainQuestions, session.mainAnswers);
  const allAdditionalAnswers = buildExamAnswers(
    additionalQuestions,
    session.additionalAnswers,
  );
  const mainAnswers = includeUnanswered
    ? allMainAnswers
    : allMainAnswers.filter((answer) => answer.selectedAnswerId !== null);
  const additionalAnswers = includeUnanswered
    ? allAdditionalAnswers
    : allAdditionalAnswers.filter((answer) => answer.selectedAnswerId !== null);
  const attempt: ExamAttempt = {
    startedAt: session.startedAt,
    finishedAt: finishedAt.toISOString(),
    durationSeconds: Math.max(
      0,
      Math.round(
        (finishedAt.getTime() - new Date(session.startedAt).getTime()) / 1000,
      ),
    ),
    mainAnswers,
    additionalAnswers,
    mainWrongAnswers: mainAnswers.filter((answer) => !answer.isCorrect).length,
    additionalWrongAnswers: additionalAnswers.filter(
      (answer) => !answer.isCorrect,
    ).length,
    passed,
    failureReason,
  };

  const id = await db.transaction(
    'rw',
    db.examAttempts,
    db.appState,
    db.questionProgress,
    async () => {
      for (const answer of [...mainAnswers, ...additionalAnswers]) {
        const question = questionsById.get(answer.questionId);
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
  const additionalLength = session.additionalQuestionIds?.length ?? -1;
  return (
    session.mode === 'exam' &&
    (session.stage === 'main' || session.stage === 'additional') &&
    (session.status === 'in-progress' ||
      session.status === 'additional-required') &&
    typeof session.startedAt === 'string' &&
    typeof session.stageStartedAt === 'string' &&
    typeof session.expiresAt === 'string' &&
    Array.isArray(session.mainQuestionIds) &&
    session.mainQuestionIds.length === 20 &&
    Array.isArray(session.additionalQuestionIds) &&
    [0, 5, 10].includes(additionalLength) &&
    typeof session.mainAnswers === 'object' &&
    session.mainAnswers !== null &&
    typeof session.additionalAnswers === 'object' &&
    session.additionalAnswers !== null &&
    typeof session.currentPosition === 'number' &&
    typeof session.remainingSeconds === 'number'
  );
}
