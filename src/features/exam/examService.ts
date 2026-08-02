import { db } from '../../db/database';
import type {
  ActiveExamSession,
  ExamAttempt,
  ExamFailureReason,
  ExamFinishReason,
} from '../../types/database';
import type { Question } from '../../types/question';
import { buildExamAnswers } from '../../utils/exam';
import { recordQuestionAnswer } from '../progress/progressService';
import { parseExamSession } from './examSessionSchema';

const ACTIVE_EXAM_KEY = 'activeExamSession';

export async function saveExamSession(
  session: ActiveExamSession,
): Promise<void> {
  const valid = parseExamSession(session);
  if (!valid)
    throw new Error('Невозможно сохранить повреждённое состояние экзамена');
  await db.appState.put({ key: ACTIVE_EXAM_KEY, value: valid });
}

export async function loadExamSession(): Promise<ActiveExamSession | null> {
  const state = await db.appState.get(ACTIVE_EXAM_KEY);
  if (!state) return null;
  const session = parseExamSession(state.value);
  if (!session) await clearExamSession();
  return session;
}

export async function clearExamSession(): Promise<void> {
  await db.appState.delete(ACTIVE_EXAM_KEY);
}

export async function finishExamSession(
  session: ActiveExamSession,
  allQuestions: Question[],
  passed: boolean,
  finishReason: ExamFinishReason,
  failureReason?: ExamFailureReason,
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
  const mainFinishedAt = new Date(session.mainFinishedAt ?? finishedAt);
  const attempt: ExamAttempt = {
    sessionId: session.sessionId,
    startedAt: session.startedAt,
    finishedAt: finishedAt.toISOString(),
    mainDurationSeconds: secondsBetween(
      new Date(session.startedAt),
      mainFinishedAt,
    ),
    additionalDurationSeconds:
      session.stage === 'additional'
        ? secondsBetween(new Date(session.stageStartedAt), finishedAt)
        : 0,
    totalDurationSeconds: secondsBetween(
      new Date(session.startedAt),
      finishedAt,
    ),
    mainAnswers,
    additionalAnswers,
    mainWrongAnswers: mainAnswers.filter((answer) => !answer.isCorrect).length,
    additionalWrongAnswers: additionalAnswers.filter(
      (answer) => !answer.isCorrect,
    ).length,
    passed,
    failureReason,
    finishReason,
  };

  try {
    return await db.transaction(
      'rw',
      db.examAttempts,
      db.appState,
      db.questionProgress,
      async () => {
        const existing = await db.examAttempts
          .where('sessionId')
          .equals(session.sessionId)
          .first();
        if (existing?.id !== undefined) return existing.id;
        for (const answer of mainAnswers) {
          const question = questionsById.get(answer.questionId);
          if (question && answer.selectedAnswerId !== null) {
            await recordQuestionAnswer(
              question,
              answer.selectedAnswerId,
              'exam-main',
            );
          }
        }
        for (const answer of additionalAnswers) {
          const question = questionsById.get(answer.questionId);
          if (question && answer.selectedAnswerId !== null) {
            await recordQuestionAnswer(
              question,
              answer.selectedAnswerId,
              'exam-additional',
            );
          }
        }
        const attemptId = await db.examAttempts.add(attempt);
        const active = await db.appState.get(ACTIVE_EXAM_KEY);
        const activeSession = parseExamSession(active?.value);
        if (activeSession?.sessionId === session.sessionId) {
          await db.appState.delete(ACTIVE_EXAM_KEY);
        }
        if (attemptId === undefined)
          throw new Error('IndexedDB не вернула ID экзаменационной попытки');
        return attemptId;
      },
    );
  } catch (error) {
    const existing = await db.examAttempts
      .where('sessionId')
      .equals(session.sessionId)
      .first();
    if (existing?.id !== undefined) return existing.id;
    throw error;
  }
}

export async function getExamAttempt(
  id: number,
): Promise<ExamAttempt | undefined> {
  return db.examAttempts.get(id);
}

export async function getRecentExamAttempts(limit = 5): Promise<ExamAttempt[]> {
  return db.examAttempts.orderBy('startedAt').reverse().limit(limit).toArray();
}

function secondsBetween(start: Date, end: Date): number {
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 1000));
}
