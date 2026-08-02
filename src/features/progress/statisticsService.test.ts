import { describe, expect, it } from 'vitest';
import type { ExamAttempt } from '../../types/database';
import { calculateExamSummary } from './statisticsService';

const answers = (correct: number) =>
  Array.from({ length: 20 }, (_, index) => ({
    questionId: `abm-01-${String(index + 1).padStart(2, '0')}`,
    selectedAnswerId: index < correct ? 1 : 2,
    correctAnswerId: 1,
    isCorrect: index < correct,
    blockNumber: Math.ceil((index + 1) / 5),
  }));

describe('статистика экзаменов', () => {
  it('считает успешные попытки, средний результат и время', () => {
    const attempts: ExamAttempt[] = [
      {
        sessionId: 'one',
        startedAt: '',
        finishedAt: '',
        mainDurationSeconds: 600,
        additionalDurationSeconds: 0,
        totalDurationSeconds: 600,
        mainAnswers: answers(20),
        additionalAnswers: [],
        mainWrongAnswers: 0,
        additionalWrongAnswers: 0,
        passed: true,
        finishReason: 'all-answered',
      },
      {
        sessionId: 'two',
        startedAt: '',
        finishedAt: '',
        mainDurationSeconds: 900,
        additionalDurationSeconds: 0,
        totalDurationSeconds: 900,
        mainAnswers: answers(16),
        additionalAnswers: [],
        mainWrongAnswers: 4,
        additionalWrongAnswers: 0,
        passed: false,
        finishReason: 'automatic-failure',
        failureReason: 'three-or-more-errors',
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
