import { useEffect, useState } from 'react';
import type { Question } from '../../types/question';
import { getReadiness, type ReadinessResult } from './readinessService';

export function useReadiness(questions: Question[]) {
  const [readiness, setReadiness] = useState<ReadinessResult>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    let active = true;
    void getReadiness(questions)
      .then((result) => {
        if (active) setReadiness(result);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Не удалось рассчитать готовность',
          );
      });
    return () => {
      active = false;
    };
  }, [questions]);
  return { readiness, error };
}
