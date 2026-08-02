import { db } from '../../db/database';
import type {
  DailyActivity,
  ExamAttempt,
  QuestionProgress,
} from '../../types/database';
import type { Question } from '../../types/question';
import {
  calculateTopicStatistics,
  type TopicStatistic,
} from '../topics/topicStatistics';

export type ReadinessFactors = {
  recentExamScore: number;
  learnedQuestionsScore: number;
  weakTopicsScore: number;
  mistakeScore: number;
  reviewConsistencyScore: number;
};

export type ReadinessResult = {
  score: number;
  factors: ReadinessFactors;
  strongestTopic?: TopicStatistic;
  weakestTopic?: TopicStatistic;
  mistakesToFix: number;
};

export function calculateReadiness(
  attempts: ExamAttempt[],
  progress: QuestionProgress[],
  topics: TopicStatistic[],
  activities: DailyActivity[],
  questionsCount: number,
  now = new Date(),
): ReadinessResult {
  const recentAttempts = [...attempts]
    .sort((left, right) => right.finishedAt.localeCompare(left.finishedAt))
    .slice(0, 5);
  const recentExamScore = recentAttempts.length
    ? average(
        recentAttempts.map(
          (attempt) =>
            (attempt.mainAnswers.filter((answer) => answer.isCorrect).length /
              20) *
            100,
        ),
      )
    : 0;
  const learnedQuestionsScore = percentage(
    progress.filter((item) => item.isLearned).length,
    questionsCount,
  );
  const studied = progress.filter((item) => item.totalAnswers > 0);
  const currentMistakes = progress.filter(
    (item) => item.wrongAnswers > 0 && item.correctStreak < 3,
  ).length;
  const mistakeScore = studied.length
    ? 100 - percentage(currentMistakes, studied.length)
    : 0;
  const confidentTopics = topics.filter(
    (topic): topic is TopicStatistic & { accuracy: number } =>
      topic.accuracy !== null,
  );
  const weakest = [...confidentTopics]
    .sort((left, right) => left.accuracy - right.accuracy)
    .slice(0, 3);
  const weakTopicsScore = weakest.length
    ? average(weakest.map((topic) => topic.accuracy))
    : 0;
  const recentDateKeys = new Set(
    Array.from({ length: 7 }, (_, offset) => {
      const date = new Date(now);
      date.setDate(date.getDate() - offset);
      return localDateKey(date);
    }),
  );
  const activeDates = new Set(
    activities
      .filter((activity) => recentDateKeys.has(activity.date))
      .map((activity) => activity.date),
  );
  const reviewConsistencyScore = Math.min(100, (activeDates.size / 7) * 100);
  const factors = {
    recentExamScore: round(recentExamScore),
    learnedQuestionsScore: round(learnedQuestionsScore),
    weakTopicsScore: round(weakTopicsScore),
    mistakeScore: round(mistakeScore),
    reviewConsistencyScore: round(reviewConsistencyScore),
  };
  return {
    score: clamp(
      round(
        factors.recentExamScore * 0.35 +
          factors.learnedQuestionsScore * 0.25 +
          factors.mistakeScore * 0.2 +
          factors.weakTopicsScore * 0.15 +
          factors.reviewConsistencyScore * 0.05,
      ),
    ),
    factors,
    strongestTopic: [...confidentTopics].sort(
      (left, right) => right.accuracy - left.accuracy,
    )[0],
    weakestTopic: weakest[0],
    mistakesToFix: currentMistakes,
  };
}

export async function getReadiness(
  questions: Question[],
): Promise<ReadinessResult> {
  const [attempts, progress, activityStates] = await Promise.all([
    db.examAttempts.toArray(),
    db.questionProgress.toArray(),
    db.appState.filter((state) => state.key.startsWith('activity:')).toArray(),
  ]);
  const activities = activityStates.flatMap((state) =>
    isDailyActivity(state.value) ? [state.value] : [],
  );
  return calculateReadiness(
    attempts,
    progress,
    calculateTopicStatistics(questions, progress),
    activities,
    questions.length,
  );
}

function isDailyActivity(value: unknown): value is DailyActivity {
  if (typeof value !== 'object' || value === null) return false;
  const activity = value as Partial<DailyActivity>;
  return (
    typeof activity.date === 'string' &&
    typeof activity.answers === 'number' &&
    typeof activity.correct === 'number'
  );
}

function percentage(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0;
}

function average(values: number[]): number {
  return values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : 0;
}

function round(value: number): number {
  return Math.round(value);
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
