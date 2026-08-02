import { describe, expect, it } from 'vitest';
import type { ExamAttempt } from '../../types/database';
import { calculateExamSummary } from './statisticsService';

describe('статистика экзаменов', () => {
  it('считает успешные попытки, средний результат и время', () => {
    const attempts: ExamAttempt[] = [
      {
        startedAt: '',
        finishedAt: '',
        durationSeconds: 600,
        correctAnswers: 20,
        wrongAnswers: 0,
        passed: true,
        answers: [],
      },
      {
        startedAt: '',
        finishedAt: '',
        durationSeconds: 900,
        correctAnswers: 15,
        wrongAnswers: 5,
        passed: false,
        answers: [],
      },
    ];
    expect(calculateExamSummary(attempts)).toEqual({
      passed: 1,
      failed: 1,
      averageResult: 18,
      averageSeconds: 750,
    });
  });
});
