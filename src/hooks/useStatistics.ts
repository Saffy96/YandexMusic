import { useEffect, useState } from 'react';
import {
  getAppStatistics,
  type AppStatistics,
} from '../features/progress/statisticsService';
import type { Question } from '../types/question';

export function useStatistics(questions: Question[]) {
  const [statistics, setStatistics] = useState<AppStatistics | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void getAppStatistics(questions)
      .then((result) => {
        if (active) setStatistics(result);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Не удалось загрузить статистику',
          );
      });
    return () => {
      active = false;
    };
  }, [questions]);
  return { statistics, error };
}
