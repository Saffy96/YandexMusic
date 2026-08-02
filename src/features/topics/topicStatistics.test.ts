import { describe, expect, it } from 'vitest';
import type { QuestionProgress } from '../../types/database';
import type { Question } from '../../types/question';
import {
  calculateTopicStatistics,
  sortTopicStatistics,
} from './topicStatistics';

const question = (id: string, topic: string): Question => ({
  id,
  category: 'ABM',
  ticketNumber: 1,
  questionNumber: 1,
  blockNumber: 1,
  text: id,
  answers: [
    { id: 1, text: 'Да', isCorrect: true },
    { id: 2, text: 'Нет', isCorrect: false },
  ],
  correctAnswerId: 1,
  explanation: 'Пояснение',
  topics: [topic],
  image: null,
});

const progress = (
  id: string,
  correct: number,
  wrong: number,
): QuestionProgress => ({
  questionId: id,
  correctAnswers: correct,
  wrongAnswers: wrong,
  correctStreak: 0,
  totalAnswers: correct + wrong,
  trainingCorrectAnswers: correct,
  trainingWrongAnswers: wrong,
  examCorrectAnswers: 0,
  examWrongAnswers: 0,
  isFavorite: false,
  isLearned: false,
  lastAnsweredAt: '2026-08-01T10:00:00.000Z',
  nextReviewAt: '2026-08-01T10:00:00.000Z',
});

describe('статистика тем', () => {
  it('не показывает уверенный процент при ответах менее чем на 5 вопросов', () => {
    const result = calculateTopicStatistics(
      [question('one', 'Тема'), question('two', 'Тема')],
      [progress('one', 1, 0), progress('two', 0, 1)],
      new Date('2026-08-02T10:00:00.000Z'),
    )[0]!;
    expect(result.accuracy).toBeNull();
    expect(result.answeredQuestions).toBe(2);
    expect(result.dueReviewCount).toBe(2);
  });

  it('считает процент и сортирует слабые темы', () => {
    const questions = [
      ...Array.from({ length: 5 }, (_, index) => question(`a-${index}`, 'А')),
      ...Array.from({ length: 5 }, (_, index) => question(`b-${index}`, 'Б')),
    ];
    const records = [
      ...Array.from({ length: 5 }, (_, index) => progress(`a-${index}`, 1, 0)),
      ...Array.from({ length: 5 }, (_, index) =>
        progress(`b-${index}`, index < 2 ? 1 : 0, index < 2 ? 0 : 1),
      ),
    ];
    const topics = calculateTopicStatistics(questions, records);
    expect(sortTopicStatistics(topics, 'weakest')[0]?.topic).toBe('Б');
    expect(topics.find((item) => item.topic === 'Б')?.accuracy).toBe(40);
  });
});
