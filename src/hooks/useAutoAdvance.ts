import { useEffect, useRef } from 'react';
import { useSettingsStore } from '../store/settingsStore';

export function useAutoAdvance(
  ready: boolean,
  saving: boolean,
  onAdvance: () => void,
) {
  const enabled = useSettingsStore((state) => state.settings.autoAdvance);
  const delay = useSettingsStore((state) => state.settings.autoAdvanceDelayMs);
  const advanceRef = useRef(onAdvance);

  useEffect(() => {
    advanceRef.current = onAdvance;
  }, [onAdvance]);

  useEffect(() => {
    if (!enabled || !ready || saving) return;
    const timeout = window.setTimeout(() => advanceRef.current(), delay);
    return () => window.clearTimeout(timeout);
  }, [delay, enabled, ready, saving]);
}
