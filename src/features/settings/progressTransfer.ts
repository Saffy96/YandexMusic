import { z } from 'zod';
import { db } from '../../db/database';
import type { ExamFailureReason } from '../../types/database';
import { SETTINGS_KEY } from './settingsService';

const questionProgressSchema = z
  .object({
    questionId: z.string().min(1),
    correctAnswers: z.number().int().nonnegative(),
    wrongAnswers: z.number().int().nonnegative(),
    correctStreak: z.number().int().nonnegative(),
    totalAnswers: z.number().int().nonnegative(),
    trainingCorrectAnswers: z.number().int().nonnegative().optional(),
    trainingWrongAnswers: z.number().int().nonnegative().optional(),
    examCorrectAnswers: z.number().int().nonnegative().optional(),
    examWrongAnswers: z.number().int().nonnegative().optional(),
    isFavorite: z.boolean(),
    isLearned: z.boolean(),
    lastAnswerCorrect: z.boolean().optional(),
    lastAnsweredAt: z.string().optional(),
    nextReviewAt: z.string().optional(),
    lastWrongAt: z.string().optional(),
  })
  .transform((progress) => ({
    ...progress,
    trainingCorrectAnswers:
      progress.trainingCorrectAnswers ?? progress.correctAnswers,
    trainingWrongAnswers:
      progress.trainingWrongAnswers ?? progress.wrongAnswers,
    examCorrectAnswers: progress.examCorrectAnswers ?? 0,
    examWrongAnswers: progress.examWrongAnswers ?? 0,
  }));

const examAnswerSchema = z.object({
  questionId: z.string(),
  selectedAnswerId: z.number().int().nullable(),
  correctAnswerId: z.number().int(),
  isCorrect: z.boolean(),
  blockNumber: z.number().int().min(1).max(4),
});

const legacyExamAnswerSchema = examAnswerSchema.omit({ blockNumber: true });

function legacyBlockNumber(questionId: string): number {
  const questionNumber = Number(questionId.match(/(\d{2})$/)?.[1]);
  return Number.isInteger(questionNumber) && questionNumber >= 1
    ? Math.min(4, Math.ceil(questionNumber / 5))
    : 1;
}

const currentExamAttemptSchema = z.object({
  id: z.number().int().positive().optional(),
  sessionId: z.string().min(1),
  startedAt: z.string(),
  finishedAt: z.string(),
  mainDurationSeconds: z.number().int().nonnegative(),
  additionalDurationSeconds: z.number().int().nonnegative(),
  totalDurationSeconds: z.number().int().nonnegative(),
  mainAnswers: z.array(examAnswerSchema),
  additionalAnswers: z.array(examAnswerSchema),
  mainWrongAnswers: z.number().int().nonnegative(),
  additionalWrongAnswers: z.number().int().nonnegative(),
  passed: z.boolean(),
  failureReason: z
    .enum([
      'three-or-more-errors',
      'two-errors-in-one-block',
      'additional-error',
    ])
    .optional(),
  finishReason: z.enum([
    'all-answered',
    'user-finished',
    'timer-expired',
    'automatic-failure',
  ]),
});

const versionTwoExamAttemptSchema = z
  .object({
    id: z.number().int().positive().optional(),
    startedAt: z.string(),
    finishedAt: z.string(),
    durationSeconds: z.number().int().nonnegative(),
    mainAnswers: z.array(examAnswerSchema),
    additionalAnswers: z.array(examAnswerSchema),
    mainWrongAnswers: z.number().int().nonnegative(),
    additionalWrongAnswers: z.number().int().nonnegative(),
    passed: z.boolean(),
    failureReason: z.string().optional(),
  })
  .transform((attempt) => ({
    id: attempt.id,
    sessionId: `import-v2-${attempt.id ?? `${attempt.startedAt}-${attempt.finishedAt}`}`,
    startedAt: attempt.startedAt,
    finishedAt: attempt.finishedAt,
    mainDurationSeconds: attempt.durationSeconds,
    additionalDurationSeconds: 0,
    totalDurationSeconds: attempt.durationSeconds,
    mainAnswers: attempt.mainAnswers,
    additionalAnswers: attempt.additionalAnswers,
    mainWrongAnswers: attempt.mainWrongAnswers,
    additionalWrongAnswers: attempt.additionalWrongAnswers,
    passed: attempt.passed,
    failureReason: normalizeImportedFailureReason(attempt.failureReason),
    finishReason:
      attempt.failureReason === 'time-expired'
        ? ('timer-expired' as const)
        : ('user-finished' as const),
  }));

const legacyExamAttemptSchema = z
  .object({
    id: z.number().int().positive().optional(),
    startedAt: z.string(),
    finishedAt: z.string(),
    durationSeconds: z.number().int().nonnegative(),
    correctAnswers: z.number().int().nonnegative(),
    wrongAnswers: z.number().int().nonnegative(),
    passed: z.boolean(),
    answers: z.array(legacyExamAnswerSchema),
  })
  .transform((attempt) => ({
    id: attempt.id,
    sessionId: `import-v1-${attempt.id ?? `${attempt.startedAt}-${attempt.finishedAt}`}`,
    startedAt: attempt.startedAt,
    finishedAt: attempt.finishedAt,
    mainDurationSeconds: attempt.durationSeconds,
    additionalDurationSeconds: 0,
    totalDurationSeconds: attempt.durationSeconds,
    mainAnswers: attempt.answers.map((answer) => ({
      ...answer,
      blockNumber: legacyBlockNumber(answer.questionId),
    })),
    additionalAnswers: [],
    mainWrongAnswers: attempt.wrongAnswers,
    additionalWrongAnswers: 0,
    passed: attempt.wrongAnswers === 0,
    failureReason: undefined,
    finishReason: 'user-finished' as const,
  }));

const examAttemptSchema = z.union([
  currentExamAttemptSchema,
  versionTwoExamAttemptSchema,
  legacyExamAttemptSchema,
]);

const appStateSchema = z.object({ key: z.string().min(1), value: z.unknown() });

export const progressExportSchema = z.object({
  format: z.literal('pdd-trainer-progress'),
  version: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  exportedAt: z.string(),
  questionProgress: z.array(questionProgressSchema),
  examAttempts: z.array(examAttemptSchema),
  appState: z.array(appStateSchema),
});

export type ProgressExport = z.infer<typeof progressExportSchema>;

export async function createProgressExport(): Promise<ProgressExport> {
  const [questionProgress, examAttempts, appState] = await Promise.all([
    db.questionProgress.toArray(),
    db.examAttempts.toArray(),
    db.appState.toArray(),
  ]);
  return {
    format: 'pdd-trainer-progress',
    version: 3,
    exportedAt: new Date().toISOString(),
    questionProgress,
    examAttempts,
    appState,
  };
}

export function parseProgressExport(text: string): ProgressExport {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('Файл не является корректным JSON');
  }
  const result = progressExportSchema.safeParse(value);
  if (!result.success) {
    throw new Error(
      `Неверный формат прогресса: ${result.error.issues[0]?.message ?? 'ошибка'}`,
    );
  }
  return result.data;
}

export async function importProgress(data: ProgressExport): Promise<void> {
  await db.transaction(
    'rw',
    db.questionProgress,
    db.examAttempts,
    db.appState,
    async () => {
      await Promise.all([
        db.questionProgress.clear(),
        db.examAttempts.clear(),
        db.appState.clear(),
      ]);
      if (data.questionProgress.length)
        await db.questionProgress.bulkPut(data.questionProgress);
      if (data.examAttempts.length)
        await db.examAttempts.bulkPut(data.examAttempts);
      if (data.appState.length) await db.appState.bulkPut(data.appState);
    },
  );
}

export async function resetAllProgress(): Promise<void> {
  const settings = await db.appState.get(SETTINGS_KEY);
  await db.transaction(
    'rw',
    db.questionProgress,
    db.examAttempts,
    db.appState,
    async () => {
      await Promise.all([
        db.questionProgress.clear(),
        db.examAttempts.clear(),
        db.appState.clear(),
      ]);
      if (settings) await db.appState.put(settings);
    },
  );
}

function normalizeImportedFailureReason(
  reason: string | undefined,
): ExamFailureReason | undefined {
  if (reason === 'three-errors') return 'three-or-more-errors';
  if (
    reason === 'three-or-more-errors' ||
    reason === 'two-errors-in-one-block' ||
    reason === 'additional-error'
  ) {
    return reason;
  }
  return undefined;
}
