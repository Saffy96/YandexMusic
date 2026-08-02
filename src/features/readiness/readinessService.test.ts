import { describe, expect, it } from 'vitest';
import type {
  DailyActivity,
  ExamAttempt,
  QuestionProgress,
} from '../../types/database';
import type { TopicStatistic } from '../topics/topicStatistics';
import { calculateReadiness } from './readinessService';

const progress = (
  id: string,
  learned: boolean,
  wrong = false,
): QuestionProgress => ({
  questionId: id,
  correctAnswers: wrong ? 0 : 1,
  wrongAnswers: wrong ? 1 : 0,
  correctStreak: wrong ? 0 : 3,
  totalAnswers: 1,
  trainingCorrectAnswers: wrong ? 0 : 1,
  trainingWrongAnswers: wrong ? 1 : 0,
  examCorrectAnswers: 0,
  examWrongAnswers: 0,
  isFavorite: false,
  isLearned: learned,
});

const exam = (correct: number, day: number): ExamAttempt => ({
  sessionId: `exam-${day}`,
  startedAt: `2026-08-${String(day).padStart(2, '0')}T10:00:00.000Z`,
  finishedAt: `2026-08-${String(day).padStart(2, '0')}T10:10:00.000Z`,
  mainDurationSeconds: 600,
  additionalDurationSeconds: 0,
  totalDurationSeconds: 600,
  mainAnswers: Array.from({ length: 20 }, (_, index) => ({
    questionId: `q-${index}`,
    selectedAnswerId: index < correct ? 1 : 2,
    correctAnswerId: 1,
    isCorrect: index < correct,
    blockNumber: Math.ceil((index + 1) / 5),
  })),
  additionalAnswers: [],
  mainWrongAnswers: 20 - correct,
  additionalWrongAnswers: 0,
  passed: correct === 20,
  finishReason: 'all-answered',
});

const topic = (name: string, accuracy: number): TopicStatistic => ({
  topic: name,
  questionsCount: 10,
  answeredQuestions: 10,
  totalAnswers: 10,
  correctAnswers: accuracy / 10,
  wrongAnswers: 10 - accuracy / 10,
  accuracy,
  dueReviewCount: 0,
});

describe('индекс готовности', () => {
  it('применяет веса 35/25/20/15/5 и возвращает расшифровку', () => {
    const activity: DailyActivity[] = Array.from({ length: 7 }, (_, index) => ({
      date: `2026-08-${String(index + 1).padStart(2, '0')}`,
      answers: 10,
      correct: 8,
    }));
    const result = calculateReadiness(
      [exam(20, 1)],
      [progress('one', true), progress('two', false, true)],
      [topic('Сильная', 90), topic('Слабая', 60)],
      activity,
      2,
      new Date('2026-08-07T12:00:00.000Z'),
    );
    expect(result.factors).toEqual({
      recentExamScore: 100,
      learnedQuestionsScore: 50,
      weakTopicsScore: 75,
      mistakeScore: 50,
      reviewConsistencyScore: 100,
    });
    expect(result.score).toBe(74);
    expect(result.strongestTopic?.topic).toBe('Сильная');
    expect(result.weakestTopic?.topic).toBe('Слабая');
    expect(result.mistakesToFix).toBe(1);
  });

  it('для нового пользователя возвращает ноль без ложной готовности', () => {
    expect(calculateReadiness([], [], [], [], 800).score).toBe(0);
  });

  it('использует только пять последних экзаменов', () => {
    const result = calculateReadiness(
      [exam(0, 1), ...[2, 3, 4, 5, 6].map((day) => exam(20, day))],
      [],
      [],
      [],
      800,
    );
    expect(result.factors.recentExamScore).toBe(100);
  });
});
