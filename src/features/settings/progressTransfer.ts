import { z } from 'zod';
import { db } from '../../db/database';
import { SETTINGS_KEY } from './settingsService';

const questionProgressSchema = z.object({
  questionId: z.string().min(1),
  correctAnswers: z.number().int().nonnegative(),
  wrongAnswers: z.number().int().nonnegative(),
  correctStreak: z.number().int().nonnegative(),
  totalAnswers: z.number().int().nonnegative(),
  isFavorite: z.boolean(),
  isLearned: z.boolean(),
  lastAnswerCorrect: z.boolean().optional(),
  lastAnsweredAt: z.string().optional(),
  nextReviewAt: z.string().optional(),
  lastWrongAt: z.string().optional(),
});

const examAnswerSchema = z.object({
  questionId: z.string(),
  selectedAnswerId: z.number().int().nullable(),
  correctAnswerId: z.number().int(),
  isCorrect: z.boolean(),
});

const examAttemptSchema = z.object({
  id: z.number().int().positive().optional(),
  startedAt: z.string(),
  finishedAt: z.string(),
  durationSeconds: z.number().int().nonnegative(),
  correctAnswers: z.number().int().nonnegative(),
  wrongAnswers: z.number().int().nonnegative(),
  passed: z.boolean(),
  answers: z.array(examAnswerSchema),
});

const appStateSchema = z.object({ key: z.string().min(1), value: z.unknown() });

export const progressExportSchema = z.object({
  format: z.literal('pdd-trainer-progress'),
  version: z.literal(1),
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
    version: 1,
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
