import { z } from 'zod';
import { db } from '../../db/database';
import type {
  DailyQuestionReason,
  DailyTrainingPlan,
  QuestionProgress,
} from '../../types/database';
import type { Question } from '../../types/question';
import {
  calculateTopicStatistics,
  type TopicStatistic,
} from '../topics/topicStatistics';

const DAILY_PLAN_KEY = 'dailyTrainingPlan';
const TARGET_QUESTION_COUNT = 20;

const dailyPlanSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    questionIds: z.array(z.string()).max(TARGET_QUESTION_COUNT),
    reasons: z.record(
      z.string(),
      z.enum(['mistake', 'due-review', 'weak-topic', 'new-question']),
    ),
    createdAt: z.string().datetime(),
  })
  .superRefine((plan, context) => {
    const ids = new Set(plan.questionIds);
    if (ids.size !== plan.questionIds.length) {
      context.addIssue({
        code: 'custom',
        message: 'В ежедневном плане есть дубликаты',
      });
    }
    if (
      plan.questionIds.some((id) => plan.reasons[id] === undefined) ||
      Object.keys(plan.reasons).some((id) => !ids.has(id))
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Причины не соответствуют вопросам плана',
      });
    }
  });

export type DailyTrainingItem = {
  questionId: string;
  reason: DailyQuestionReason;
};

export function selectDailyTrainingQuestions(
  questions: Question[],
  progress: QuestionProgress[],
  topics: TopicStatistic[],
  now = new Date(),
  random: () => number = Math.random,
  excludedQuestionIds: ReadonlySet<string> = new Set(),
): DailyTrainingItem[] {
  const progressById = new Map(progress.map((item) => [item.questionId, item]));
  const selected = new Map<string, DailyQuestionReason>();
  const add = (
    candidates: Question[],
    reason: DailyQuestionReason,
    limit: number,
    allowExcluded = false,
  ) => {
    for (const question of shuffle(candidates, random)) {
      if (selected.size >= TARGET_QUESTION_COUNT || limit <= 0) break;
      if (selected.has(question.id)) continue;
      if (!allowExcluded && excludedQuestionIds.has(question.id)) continue;
      selected.set(question.id, reason);
      limit -= 1;
    }
  };

  add(
    questions.filter((question) => {
      const item = progressById.get(question.id);
      return (
        item !== undefined && item.wrongAnswers > 0 && item.correctStreak < 3
      );
    }),
    'mistake',
    5,
  );
  add(
    questions.filter((question) => {
      const nextReviewAt = progressById.get(question.id)?.nextReviewAt;
      return nextReviewAt !== undefined && new Date(nextReviewAt) <= now;
    }),
    'due-review',
    5,
  );
  const weakTopicNames = new Set(
    topics
      .filter((topic) => topic.accuracy !== null)
      .sort((left, right) => left.accuracy! - right.accuracy!)
      .slice(0, 3)
      .map((topic) => topic.topic),
  );
  add(
    questions.filter((question) =>
      question.topics.some((topic) => weakTopicNames.has(topic)),
    ),
    'weak-topic',
    5,
  );
  add(
    questions.filter(
      (question) => (progressById.get(question.id)?.totalAnswers ?? 0) === 0,
    ),
    'new-question',
    TARGET_QUESTION_COUNT,
  );
  if (selected.size < TARGET_QUESTION_COUNT) {
    add(
      questions.filter(
        (question) => !(progressById.get(question.id)?.isLearned ?? false),
      ),
      'due-review',
      TARGET_QUESTION_COUNT,
    );
  }
  if (selected.size < TARGET_QUESTION_COUNT) {
    add(questions, 'due-review', TARGET_QUESTION_COUNT, true);
  }
  return shuffle(
    [...selected].map(([questionId, reason]) => ({ questionId, reason })),
    random,
  );
}

export async function getOrCreateDailyTrainingPlan(
  questions: Question[],
  now = new Date(),
): Promise<DailyTrainingPlan> {
  const date = localDateKey(now);
  const knownIds = new Set(questions.map((question) => question.id));
  const stored = await db.appState.get(DAILY_PLAN_KEY);
  const parsed = dailyPlanSchema.safeParse(stored?.value);
  if (
    parsed.success &&
    parsed.data.date === date &&
    parsed.data.questionIds.every((id) => knownIds.has(id))
  ) {
    return parsed.data;
  }
  return createAndSaveDailyTrainingPlan(questions, now);
}

export async function createNextDailyTrainingPlan(
  questions: Question[],
  previousQuestionIds: readonly string[],
  now = new Date(),
): Promise<DailyTrainingPlan> {
  return createAndSaveDailyTrainingPlan(
    questions,
    now,
    new Set(previousQuestionIds),
  );
}

async function createAndSaveDailyTrainingPlan(
  questions: Question[],
  now: Date,
  excludedQuestionIds: ReadonlySet<string> = new Set(),
): Promise<DailyTrainingPlan> {
  const date = localDateKey(now);
  const progress = await db.questionProgress.toArray();
  const items = selectDailyTrainingQuestions(
    questions,
    progress,
    calculateTopicStatistics(questions, progress, now),
    now,
    Math.random,
    excludedQuestionIds,
  );
  const plan: DailyTrainingPlan = {
    date,
    questionIds: items.map((item) => item.questionId),
    reasons: Object.fromEntries(
      items.map((item) => [item.questionId, item.reason]),
    ),
    createdAt: now.toISOString(),
  };
  await db.appState.put({ key: DAILY_PLAN_KEY, value: plan });
  return plan;
}

export function calculateDailyTrainingSummary(
  plan: DailyTrainingPlan,
  questions: Question[],
  answers: Record<string, number>,
) {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const correctIds = plan.questionIds.filter((id) => {
    const question = byId.get(id);
    return question && answers[id] === question.correctAnswerId;
  });
  const improvedTopics = new Map<string, number>();
  for (const id of correctIds) {
    if (plan.reasons[id] !== 'weak-topic') continue;
    for (const topic of byId.get(id)?.topics ?? []) {
      improvedTopics.set(topic, (improvedTopics.get(topic) ?? 0) + 1);
    }
  }
  return {
    fixedMistakes: correctIds.filter((id) => plan.reasons[id] === 'mistake')
      .length,
    learnedNew: plan.questionIds.filter(
      (id) => plan.reasons[id] === 'new-question' && answers[id] !== undefined,
    ).length,
    reviewed: plan.questionIds.filter(
      (id) =>
        (plan.reasons[id] === 'due-review' ||
          plan.reasons[id] === 'weak-topic') &&
        answers[id] !== undefined,
    ).length,
    improvedTopic: [...improvedTopics].sort(
      (left, right) => right[1] - left[1],
    )[0]?.[0],
  };
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}
