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
        mainAnswers: [],
        additionalAnswers: [],
        mainWrongAnswers: 0,
        additionalWrongAnswers: 0,
        passed: true,
      },
      {
        startedAt: '',
        finishedAt: '',
        durationSeconds: 900,
        mainAnswers: [],
        additionalAnswers: [],
        mainWrongAnswers: 5,
        additionalWrongAnswers: 0,
        passed: false,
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
