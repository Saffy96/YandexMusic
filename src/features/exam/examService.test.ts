import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/database';
import type { ActiveExamSession } from '../../types/database';
import { loadTestQuestionDatabase } from '../../test/loadQuestionDatabase';
import {
  finishExamSession,
  loadExamSession,
  saveExamSession,
} from './examService';

const questions = loadTestQuestionDatabase().questions;
const mainQuestions = [1, 2, 3, 4].flatMap((blockNumber) =>
  questions
    .filter((question) => question.blockNumber === blockNumber)
    .slice(0, 5),
);
const additionalQuestions = questions
  .filter((question) => !mainQuestions.some((main) => main.id === question.id))
  .slice(0, 5);

function mainSession(
  overrides: Partial<ActiveExamSession> = {},
): ActiveExamSession {
  const startedAt = new Date('2026-08-02T10:00:00.000Z');
  return {
    sessionId: 'session-test-1',
    mode: 'exam',
    stage: 'main',
    status: 'in-progress',
    startedAt: startedAt.toISOString(),
    stageStartedAt: startedAt.toISOString(),
    expiresAt: new Date(startedAt.getTime() + 1_200_000).toISOString(),
    mainQuestionIds: mainQuestions.map((question) => question.id),
    additionalQuestionIds: [],
    mainAnswers: Object.fromEntries(
      mainQuestions.map((question) => [question.id, question.correctAnswerId]),
    ),
    additionalAnswers: {},
    currentPosition: 19,
    remainingSeconds: 100,
    updatedAt: startedAt.toISOString(),
    ...overrides,
  };
}

describe('сохранение экзамена в IndexedDB', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterAll(async () => {
    await db.delete();
  });

  it('восстанавливает основную часть, даже если её таймер уже истёк', async () => {
    const session = mainSession({
      expiresAt: '2026-08-02T10:20:00.000Z',
      remainingSeconds: 0,
    });
    await saveExamSession(session);
    expect(await loadExamSession()).toEqual(session);
  });

  it('восстанавливает дополнительную часть со всеми ответами', async () => {
    const session = mainSession({
      stage: 'additional',
      status: 'additional-required',
      mainFinishedAt: '2026-08-02T10:10:00.000Z',
      stageStartedAt: '2026-08-02T10:10:00.000Z',
      expiresAt: '2026-08-02T10:15:00.000Z',
      additionalQuestionIds: additionalQuestions.map((question) => question.id),
      additionalAnswers: {
        [additionalQuestions[0]!.id]: additionalQuestions[0]!.correctAnswerId,
      },
      currentPosition: 1,
      additionalSelectionMode: 'block-fallback',
      requestedTopics: [],
    });
    await saveExamSession(session);
    expect(await loadExamSession()).toEqual(session);
  });

  it('удаляет повреждённую сессию вместо аварийного восстановления', async () => {
    await db.appState.put({
      key: 'activeExamSession',
      value: { ...mainSession(), mainQuestionIds: ['unknown'] },
    });
    expect(await loadExamSession()).toBeNull();
    expect(await db.appState.get('activeExamSession')).toBeUndefined();
  });

  it('повторное завершение возвращает существующую попытку', async () => {
    const session = mainSession();
    await saveExamSession(session);
    const finishedAt = new Date('2026-08-02T10:10:00.000Z');
    const firstId = await finishExamSession(
      session,
      questions,
      true,
      'all-answered',
      undefined,
      true,
      finishedAt,
    );
    const secondId = await finishExamSession(
      session,
      questions,
      true,
      'all-answered',
      undefined,
      true,
      finishedAt,
    );
    expect(secondId).toBe(firstId);
    expect(await db.examAttempts.count()).toBe(1);
  });

  it('таймер и последний ответ одновременно создают только одну попытку', async () => {
    const session = mainSession();
    await saveExamSession(session);
    const finishedAt = new Date('2026-08-02T10:10:00.000Z');
    const ids = await Promise.all([
      finishExamSession(
        session,
        questions,
        true,
        'all-answered',
        undefined,
        true,
        finishedAt,
      ),
      finishExamSession(
        session,
        questions,
        true,
        'timer-expired',
        undefined,
        true,
        finishedAt,
      ),
    ]);
    expect(ids[0]).toBe(ids[1]);
    expect(await db.examAttempts.count()).toBe(1);
    expect(await db.questionProgress.count()).toBe(20);
    expect(
      (await db.questionProgress.toArray()).reduce(
        (total, progress) => total + progress.examCorrectAnswers,
        0,
      ),
    ).toBe(20);
    expect(await loadExamSession()).toBeNull();
  });

  it('истёкшая восстановленная сессия завершается с причиной timer-expired', async () => {
    const session = mainSession({ remainingSeconds: 0 });
    await saveExamSession(session);
    const restored = await loadExamSession();
    expect(restored).not.toBeNull();
    const id = await finishExamSession(
      restored!,
      questions,
      true,
      'timer-expired',
      undefined,
      true,
      new Date('2026-08-02T10:20:01.000Z'),
    );
    expect((await db.examAttempts.get(id))?.finishReason).toBe('timer-expired');
  });
});
