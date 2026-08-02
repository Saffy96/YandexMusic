import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/database';
import type { Question } from '../../types/question';
import {
  createMarathonSession,
  loadMarathonSession,
  resetMarathonSession,
  saveMarathonSession,
} from './marathonService';

const questions = ['one', 'two', 'three'].map((id, index): Question => ({
  id,
  category: 'ABM',
  ticketNumber: 1,
  questionNumber: index + 1,
  blockNumber: 1,
  text: id,
  answers: [
    { id: 1, text: 'Да', isCorrect: true },
    { id: 2, text: 'Нет', isCorrect: false },
  ],
  correctAnswerId: 1,
  explanation: 'Пояснение',
  topics: ['Тема'],
  image: null,
}));

describe('марафон', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });
  afterAll(async () => {
    await db.delete();
  });

  it('создаёт уникальный порядок и восстанавливает позицию с ответами', async () => {
    const session = createMarathonSession(
      questions,
      new Date('2026-08-02T10:00:00.000Z'),
      () => 0.5,
    );
    expect(new Set(session.questionIds)).toEqual(
      new Set(['one', 'two', 'three']),
    );
    const updated = {
      ...session,
      currentPosition: 1,
      answers: { [session.questionIds[0]!]: 1 },
    };
    await saveMarathonSession(updated);
    expect(await loadMarathonSession(questions)).toEqual(updated);
  });

  it('сбрасывает только состояние марафона', async () => {
    await db.questionProgress.put({
      questionId: 'one',
      correctAnswers: 1,
      wrongAnswers: 0,
      correctStreak: 1,
      totalAnswers: 1,
      trainingCorrectAnswers: 1,
      trainingWrongAnswers: 0,
      examCorrectAnswers: 0,
      examWrongAnswers: 0,
      isFavorite: false,
      isLearned: false,
    });
    await saveMarathonSession(createMarathonSession(questions));
    await resetMarathonSession();
    expect(await loadMarathonSession(questions)).toBeNull();
    expect(await db.questionProgress.get('one')).toBeDefined();
  });
});
