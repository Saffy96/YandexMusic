import { describe, expect, it } from 'vitest';
import type { QuestionProgress } from '../types/database';
import type { Question } from '../types/question';
import { summarizeTicket } from './useTicketProgress';

const question = (questionNumber: number): Question => ({
  id: `abm-01-${String(questionNumber).padStart(2, '0')}`,
  category: 'ABM',
  ticketNumber: 1,
  questionNumber,
  blockNumber: Math.ceil(questionNumber / 5),
  text: `Вопрос ${questionNumber}`,
  answers: [],
  correctAnswerId: 1,
  explanation: '',
  topics: [],
  image: null,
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

describe('прогресс билета', () => {
  it('показывает текущие вопросы к повторению, а не все старые ошибки', () => {
    const questions = Array.from({ length: 20 }, (_, index) =>
      question(index + 1),
    );
    const first = questions[0]!;
    const second = questions[1]!;
    const third = questions[2]!;
    const records = new Map<string, QuestionProgress>([
      [
        first.id,
        progress(first.id, {
          totalAnswers: 1,
          correctAnswers: 1,
          correctStreak: 1,
          lastAnswerCorrect: true,
        }),
      ],
      [
        second.id,
        progress(second.id, {
          totalAnswers: 2,
          correctAnswers: 1,
          wrongAnswers: 1,
          correctStreak: 1,
          lastAnswerCorrect: true,
        }),
      ],
      [
        third.id,
        progress(third.id, {
          totalAnswers: 4,
          correctAnswers: 3,
          wrongAnswers: 1,
          correctStreak: 3,
          lastAnswerCorrect: true,
        }),
      ],
    ]);

    expect(summarizeTicket(1, questions, records)).toMatchObject({
      answered: 3,
      correct: 2,
      mistakes: 1,
      percentage: 15,
      status: 'in-progress',
    });
  });
});
