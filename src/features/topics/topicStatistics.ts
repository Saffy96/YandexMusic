import type { QuestionProgress } from '../../types/database';
import type { Question } from '../../types/question';
import { db } from '../../db/database';

export type TopicStatistic = {
  topic: string;
  questionsCount: number;
  answeredQuestions: number;
  totalAnswers: number;
  correctAnswers: number;
  wrongAnswers: number;
  accuracy: number | null;
  lastAnsweredAt?: string;
  dueReviewCount: number;
};

export type TopicSort = 'weakest' | 'strongest' | 'alphabetical' | 'due-review';

const MIN_QUESTIONS_FOR_CONFIDENCE = 5;

export async function getTopicStatistics(
  questions: Question[],
  now = new Date(),
): Promise<TopicStatistic[]> {
  return calculateTopicStatistics(
    questions,
    await db.questionProgress.toArray(),
    now,
  );
}

export function calculateTopicStatistics(
  questions: Question[],
  progress: QuestionProgress[],
  now = new Date(),
): TopicStatistic[] {
  const progressById = new Map(progress.map((item) => [item.questionId, item]));
  const topics = new Map<string, Question[]>();
  for (const question of questions) {
    for (const topic of question.topics) {
      topics.set(topic, [...(topics.get(topic) ?? []), question]);
    }
  }
  return [...topics.entries()].map(([topic, topicQuestions]) => {
    const records = topicQuestions.flatMap(
      (question) => progressById.get(question.id) ?? [],
    );
    const answeredRecords = records.filter((record) => record.totalAnswers > 0);
    const totalAnswers = sum(records.map((record) => record.totalAnswers));
    const correctAnswers = sum(records.map((record) => record.correctAnswers));
    const lastAnsweredAt = answeredRecords
      .flatMap((record) => record.lastAnsweredAt ?? [])
      .sort()
      .at(-1);
    return {
      topic,
      questionsCount: topicQuestions.length,
      answeredQuestions: answeredRecords.length,
      totalAnswers,
      correctAnswers,
      wrongAnswers: sum(records.map((record) => record.wrongAnswers)),
      accuracy:
        answeredRecords.length >= MIN_QUESTIONS_FOR_CONFIDENCE &&
        totalAnswers > 0
          ? Math.round((correctAnswers / totalAnswers) * 100)
          : null,
      lastAnsweredAt,
      dueReviewCount: records.filter(
        (record) =>
          record.nextReviewAt !== undefined &&
          new Date(record.nextReviewAt).getTime() <= now.getTime(),
      ).length,
    };
  });
}

export function sortTopicStatistics(
  topics: TopicStatistic[],
  sort: TopicSort,
): TopicStatistic[] {
  return [...topics].sort((left, right) => {
    if (sort === 'alphabetical')
      return left.topic.localeCompare(right.topic, 'ru');
    if (sort === 'due-review')
      return right.dueReviewCount - left.dueReviewCount;
    const leftAccuracy = left.accuracy ?? (sort === 'weakest' ? 101 : -1);
    const rightAccuracy = right.accuracy ?? (sort === 'weakest' ? 101 : -1);
    return sort === 'weakest'
      ? leftAccuracy - rightAccuracy
      : rightAccuracy - leftAccuracy;
  });
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
