import type { PropsWithChildren } from 'react';
import { SettingsEffects } from './SettingsEffects';

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <>
      <SettingsEffects />
      {children}
    </>
  );
}
