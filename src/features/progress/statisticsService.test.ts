import { describe, expect, it } from 'vitest';
import type { ExamAttempt, QuestionProgress } from '../../types/database';
import {
  calculateExamSummary,
  summarizeQuestionProgress,
} from './statisticsService';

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

const progress = (
  questionId: string,
  overrides: Partial<QuestionProgress>,
): QuestionProgress => ({
  questionId,
  correctAnswers: 0,
  wrongAnswers: 0,
  correctStreak: 0,
  totalAnswers: 0,
  trainingCorrectAnswers: 0,
  trainingWrongAnswers: 0,
  examCorrectAnswers: 0,
  examWrongAnswers: 0,
  isFavorite: false,
  isLearned: false,
  ...overrides,
});

describe('статистика вопросов', () => {
  it('не смешивает пройденные и закреплённые вопросы', () => {
    const result = summarizeQuestionProgress([
      progress('new', {}),
      progress('answered', {
        totalAnswers: 1,
        correctAnswers: 1,
        correctStreak: 1,
        lastAnswerCorrect: true,
      }),
      progress('learned', {
        totalAnswers: 5,
        correctAnswers: 5,
        correctStreak: 5,
        isLearned: true,
        lastAnswerCorrect: true,
      }),
      progress('mistake', {
        totalAnswers: 2,
        correctAnswers: 1,
        wrongAnswers: 1,
        correctStreak: 1,
        lastAnswerCorrect: true,
      }),
      progress('fixed', {
        totalAnswers: 4,
        correctAnswers: 3,
        wrongAnswers: 1,
        correctStreak: 3,
        lastAnswerCorrect: true,
      }),
    ]);

    expect(result).toEqual({
      totalAnswers: 12,
      correctAnswers: 10,
      accuracy: 83,
      studiedQuestions: 4,
      learnedQuestions: 1,
      currentMistakes: 1,
      correctedMistakes: 1,
    });
  });
});
