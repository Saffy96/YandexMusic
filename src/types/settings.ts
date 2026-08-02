export type ThemePreference = 'light' | 'dark' | 'system';

export type AppSettings = {
  theme: ThemePreference;
  shuffleAnswers: boolean;
  autoAdvance: boolean;
  autoAdvanceDelayMs: number;
};
