import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  clearExamSession,
  finishExamSession,
  loadExamSession,
  saveExamSession,
} from '../features/exam/examService';
import { useExamStore } from '../store/examStore';
import type { ActiveExamSession } from '../types/database';
import type { Question } from '../types/question';
import { EXAM_DURATION_SECONDS, selectExamQuestions } from '../utils/exam';

export function useExam(allQuestions: Question[]) {
  const navigate = useNavigate();
  const session = useExamStore((state) => state.session);
  const setSession = useExamStore((state) => state.setSession);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(
    EXAM_DURATION_SECONDS,
  );
  const finishingRef = useRef(false);
  const questionsById = useMemo(
    () => new Map(allQuestions.map((question) => [question.id, question])),
    [allQuestions],
  );
  const examQuestions = useMemo(
    () =>
      session?.questionIds.flatMap((id) => questionsById.get(id) ?? []) ?? [],
    [questionsById, session?.questionIds],
  );

  const finish = useCallback(
    async (targetSession: ActiveExamSession) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      try {
        const selectedQuestions = targetSession.questionIds.flatMap(
          (id) => questionsById.get(id) ?? [],
        );
        const attemptId = await finishExamSession(
          targetSession,
          selectedQuestions,
        );
        setSession(null);
        navigate(`/exam/result/${attemptId}`, { replace: true });
      } catch (cause: unknown) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось завершить экзамен',
        );
        finishingRef.current = false;
      }
    },
    [navigate, questionsById, setSession],
  );

  useEffect(() => {
    let active = true;
    void loadExamSession()
      .then(async (stored) => {
        if (!active || !stored) return;
        setSession(stored);
        const remaining = Math.max(
          0,
          Math.ceil((new Date(stored.expiresAt).getTime() - Date.now()) / 1000),
        );
        setRemainingSeconds(remaining);
        if (remaining === 0) await finish(stored);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Ошибка восстановления экзамена',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [finish, setSession]);

  useEffect(() => {
    if (!session) return;
    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(session.expiresAt).getTime() - Date.now()) / 1000),
      );
      setRemainingSeconds(remaining);
      if (remaining === 0) void finish(session);
    };
    updateTimer();
    const interval = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(interval);
  }, [finish, session]);

  const start = async () => {
    setError(null);
    const selected = selectExamQuestions(allQuestions);
    const startedAt = new Date();
    const newSession: ActiveExamSession = {
      mode: 'exam',
      startedAt: startedAt.toISOString(),
      expiresAt: new Date(
        startedAt.getTime() + EXAM_DURATION_SECONDS * 1000,
      ).toISOString(),
      questionIds: selected.map((question) => question.id),
      answers: {},
      currentPosition: 0,
      remainingSeconds: EXAM_DURATION_SECONDS,
      updatedAt: startedAt.toISOString(),
    };
    await saveExamSession(newSession);
    setRemainingSeconds(EXAM_DURATION_SECONDS);
    setSession(newSession);
  };

  const answer = async (answerId: number) => {
    if (!session) return;
    const question = examQuestions[session.currentPosition];
    if (!question) return;
    const updated: ActiveExamSession = {
      ...session,
      answers: { ...session.answers, [question.id]: answerId },
      remainingSeconds,
      updatedAt: new Date().toISOString(),
    };
    setSession(updated);
    await saveExamSession(updated);
    if (Object.keys(updated.answers).length === updated.questionIds.length) {
      await finish(updated);
    }
  };

  const goTo = async (position: number) => {
    if (!session || position < 0 || position >= session.questionIds.length)
      return;
    const updated: ActiveExamSession = {
      ...session,
      currentPosition: position,
      remainingSeconds,
      updatedAt: new Date().toISOString(),
    };
    setSession(updated);
    await saveExamSession(updated);
  };

  const discard = async () => {
    await clearExamSession();
    setSession(null);
  };

  return {
    session,
    examQuestions,
    currentQuestion: session
      ? examQuestions[session.currentPosition]
      : undefined,
    remainingSeconds,
    loading,
    error,
    start,
    answer,
    goTo,
    finish: session ? () => finish(session) : async () => undefined,
    discard,
  };
}
