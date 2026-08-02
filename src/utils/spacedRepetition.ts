import type { QuestionProgress } from '../types/database';

const REVIEW_DAYS = [1, 3, 7, 14, 30] as const;

export type ReviewUpdate = Pick<
  QuestionProgress,
  'correctStreak' | 'isLearned' | 'nextReviewAt' | 'lastWrongAt'
>;

export function calculateReviewUpdate(
  previous: QuestionProgress | undefined,
  correct: boolean,
  now = new Date(),
): ReviewUpdate {
  if (!correct) {
    return {
      correctStreak: 0,
      isLearned: false,
      nextReviewAt: now.toISOString(),
      lastWrongAt: now.toISOString(),
    };
  }
  const correctStreak = (previous?.correctStreak ?? 0) + 1;
  const days =
    REVIEW_DAYS[Math.min(correctStreak, REVIEW_DAYS.length) - 1] ?? 30;
  const nextReview = new Date(now);
  nextReview.setDate(nextReview.getDate() + days);
  return {
    correctStreak,
    isLearned: correctStreak >= 5,
    nextReviewAt: nextReview.toISOString(),
    lastWrongAt: previous?.lastWrongAt,
  };
}
