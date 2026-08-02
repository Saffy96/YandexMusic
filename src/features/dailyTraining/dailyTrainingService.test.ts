import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/database';
import type { DailyTrainingPlan, QuestionProgress } from '../../types/database';
import type { Question } from '../../types/question';
import type { TopicStatistic } from '../topics/topicStatistics';
import {
  calculateDailyTrainingSummary,
  createNextDailyTrainingPlan,
  getOrCreateDailyTrainingPlan,
  selectDailyTrainingQuestions,
} from './dailyTrainingService';

const questions: Question[] = Array.from({ length: 50 }, (_, index) => ({
  id: `q-${index}`,
  category: 'ABM',
  ticketNumber: 1,
  questionNumber: (index % 20) + 1,
  blockNumber: Math.floor((index % 20) / 5) + 1,
  text: `Вопрос ${index}`,
  answers: [
    { id: 1, text: 'Да', isCorrect: true },
    { id: 2, text: 'Нет', isCorrect: false },
  ],
  correctAnswerId: 1,
  explanation: 'Пояснение',
  topics: index >= 10 && index < 15 ? ['Слабая'] : ['Другая'],
  image: null,
}));

const baseProgress = (id: string): QuestionProgress => ({
  questionId: id,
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

const weakTopic: TopicStatistic = {
  topic: 'Слабая',
  questionsCount: 5,
  answeredQuestions: 5,
  totalAnswers: 10,
  correctAnswers: 4,
  wrongAnswers: 6,
  accuracy: 40,
  dueReviewCount: 0,
};

describe('тренировка на сегодня', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });
  afterAll(async () => {
    await db.delete();
  });

  it('собирает до 20 уникальных вопросов и сохраняет причины', () => {
    const progress = [
      ...questions.slice(0, 5).map((question) => ({
        ...baseProgress(question.id),
        wrongAnswers: 1,
        correctAnswers: 0,
        correctStreak: 0,
      })),
      ...questions.slice(5, 10).map((question) => ({
        ...baseProgress(question.id),
        nextReviewAt: '2026-08-01T00:00:00.000Z',
      })),
    ];
    const result = selectDailyTrainingQuestions(
      questions,
      progress,
      [weakTopic],
      new Date('2026-08-02T00:00:00.000Z'),
      () => 0.5,
    );
    expect(result).toHaveLength(20);
    expect(new Set(result.map((item) => item.questionId)).size).toBe(20);
    expect(result.filter((item) => item.reason === 'mistake')).toHaveLength(5);
    expect(result.filter((item) => item.reason === 'due-review')).toHaveLength(
      5,
    );
    expect(result.filter((item) => item.reason === 'weak-topic')).toHaveLength(
      5,
    );
    expect(
      result.filter((item) => item.reason === 'new-question'),
    ).toHaveLength(5);
  });

  it('подводит итог по причинам включения', () => {
    const plan: DailyTrainingPlan = {
      date: '2026-08-02',
      questionIds: ['q-0', 'q-5', 'q-10', 'q-20'],
      reasons: {
        'q-0': 'mistake',
        'q-5': 'due-review',
        'q-10': 'weak-topic',
        'q-20': 'new-question',
      },
      createdAt: '2026-08-02T00:00:00.000Z',
    };
    expect(
      calculateDailyTrainingSummary(plan, questions, {
        'q-0': 1,
        'q-5': 1,
        'q-10': 1,
        'q-20': 2,
      }),
    ).toEqual({
      fixedMistakes: 1,
      learnedNew: 1,
      reviewed: 2,
      improvedTopic: 'Слабая',
    });
  });

  it('повторно открывает сохранённый план того же дня', async () => {
    const now = new Date('2026-08-02T10:00:00.000Z');
    const first = await getOrCreateDailyTrainingPlan(questions, now);
    const second = await getOrCreateDailyTrainingPlan(
      questions,
      new Date('2026-08-02T18:00:00.000Z'),
    );
    expect(second).toEqual(first);
    expect(second.questionIds).toHaveLength(20);
  });

  it('создаёт повторную тренировку с другими вопросами', async () => {
    const now = new Date('2026-08-02T10:00:00.000Z');
    const first = await getOrCreateDailyTrainingPlan(questions, now);
    const second = await createNextDailyTrainingPlan(
      questions,
      first.questionIds,
      new Date('2026-08-02T11:00:00.000Z'),
    );

    expect(second.questionIds).toHaveLength(20);
    expect(
      second.questionIds.filter((id) => first.questionIds.includes(id)),
    ).toHaveLength(0);
  });
});
