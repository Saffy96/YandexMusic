import { useEffect, useMemo, useState } from 'react';
import type { ActiveMarathonSession } from '../../types/database';
import type { Question } from '../../types/question';
import { recordQuestionAnswer } from '../progress/progressService';
import {
  createMarathonSession,
  loadMarathonSession,
  resetMarathonSession,
  saveMarathonSession,
} from './marathonService';

export function useMarathon(questions: Question[]) {
  const [session, setSession] = useState<ActiveMarathonSession | null>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const byId = useMemo(
    () => new Map(questions.map((question) => [question.id, question])),
    [questions],
  );
  const currentQuestion = session
    ? byId.get(session.questionIds[session.currentPosition] ?? '')
    : undefined;

  useEffect(() => {
    let active = true;
    void loadMarathonSession(questions)
      .then((stored) => {
        if (active) setSession(stored);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Не удалось восстановить марафон',
          );
      });
    return () => {
      active = false;
    };
  }, [questions]);

  const start = async () => {
    setError(undefined);
    const created = createMarathonSession(questions);
    await saveMarathonSession(created);
    setSession(created);
  };

  const answer = async (answerId: number) => {
    if (
      !session ||
      !currentQuestion ||
      session.answers[currentQuestion.id] !== undefined ||
      saving
    )
      return;
    setSaving(true);
    setError(undefined);
    const updated = {
      ...session,
      answers: { ...session.answers, [currentQuestion.id]: answerId },
      updatedAt: new Date().toISOString(),
    };
    setSession(updated);
    try {
      await recordQuestionAnswer(currentQuestion, answerId, 'training');
      await saveMarathonSession(updated);
    } catch (cause: unknown) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось сохранить ответ',
      );
    } finally {
      setSaving(false);
    }
  };

  const next = async (skipAnswered: boolean) => {
    if (!session) return;
    let position = Math.min(
      session.currentPosition + 1,
      session.questionIds.length,
    );
    if (skipAnswered) {
      while (
        position < session.questionIds.length &&
        session.answers[session.questionIds[position]!] !== undefined
      ) {
        position += 1;
      }
    }
    const updated = {
      ...session,
      currentPosition: position,
      updatedAt: new Date().toISOString(),
    };
    setSession(updated);
    await saveMarathonSession(updated);
  };

  const reset = async () => {
    await resetMarathonSession();
    setSession(null);
  };

  const answeredQuestions = session
    ? session.questionIds.flatMap((id) => {
        const question = byId.get(id);
        return question && session.answers[id] !== undefined ? [question] : [];
      })
    : [];

  return {
    session,
    loading: session === undefined,
    currentQuestion,
    selectedAnswerId:
      session && currentQuestion
        ? (session.answers[currentQuestion.id] ?? null)
        : null,
    answeredCount: answeredQuestions.length,
    correctCount: answeredQuestions.filter(
      (question) => session?.answers[question.id] === question.correctAnswerId,
    ).length,
    wrongCount: answeredQuestions.filter(
      (question) => session?.answers[question.id] !== question.correctAnswerId,
    ).length,
    saving,
    error,
    start,
    answer,
    next,
    reset,
  };
}
