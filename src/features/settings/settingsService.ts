import { z } from 'zod';
import { db } from '../../db/database';
import type { AppSettings } from '../../types/settings';

export const SETTINGS_KEY = 'settings';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  shuffleAnswers: false,
  autoAdvance: false,
  autoAdvanceDelayMs: 1500,
};

const settingsSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']),
  shuffleAnswers: z.boolean(),
  autoAdvance: z.boolean(),
  autoAdvanceDelayMs: z.number().int().min(500).max(5000),
});

export async function loadSettings(): Promise<AppSettings> {
  const state = await db.appState.get(SETTINGS_KEY);
  const result = settingsSchema.safeParse(state?.value);
  return result.success ? result.data : DEFAULT_SETTINGS;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await db.appState.put({ key: SETTINGS_KEY, value: settings });
}

export function parseSettings(value: unknown): AppSettings | null {
  const result = settingsSchema.safeParse(value);
  return result.success ? result.data : null;
}
