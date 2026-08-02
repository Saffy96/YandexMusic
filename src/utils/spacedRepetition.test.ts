import { describe, expect, it } from 'vitest';
import type { QuestionProgress } from '../types/database';
import { calculateReviewUpdate } from './spacedRepetition';

const base: QuestionProgress = {
  questionId: 'abm-01-01',
  correctAnswers: 0,
  wrongAnswers: 1,
  correctStreak: 0,
  totalAnswers: 1,
  trainingCorrectAnswers: 0,
  trainingWrongAnswers: 1,
  examCorrectAnswers: 0,
  examWrongAnswers: 0,
  isFavorite: false,
  isLearned: false,
};

describe('интервальное повторение', () => {
  it.each([
    [0, 1],
    [1, 3],
    [2, 7],
    [3, 14],
    [4, 30],
    [5, 30],
  ])('назначает интервал после серии %i', (previousStreak, expectedDays) => {
    const now = new Date('2026-08-02T12:00:00.000Z');
    const update = calculateReviewUpdate(
      { ...base, correctStreak: previousStreak },
      true,
      now,
    );
    expect(update.correctStreak).toBe(previousStreak + 1);
    expect(new Date(update.nextReviewAt!).getTime() - now.getTime()).toBe(
      expectedDays * 86_400_000,
    );
  });

  it('сбрасывает серию и дату повторения после ошибки', () => {
    const now = new Date('2026-08-02T12:00:00.000Z');
    const update = calculateReviewUpdate(
      { ...base, correctStreak: 4 },
      false,
      now,
    );
    expect(update.correctStreak).toBe(0);
    expect(update.isLearned).toBe(false);
    expect(update.nextReviewAt).toBe(now.toISOString());
    expect(update.lastWrongAt).toBe(now.toISOString());
  });

  it('считает вопрос изученным после пяти верных ответов подряд', () => {
    expect(
      calculateReviewUpdate({ ...base, correctStreak: 4 }, true).isLearned,
    ).toBe(true);
  });
});
