import type { PropsWithChildren } from 'react';
import { SettingsEffects } from './SettingsEffects';
import { QuestionDatabaseProvider } from '../features/questions/QuestionDatabaseProvider';

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <>
      <SettingsEffects />
      <QuestionDatabaseProvider>{children}</QuestionDatabaseProvider>
    </>
  );
}
