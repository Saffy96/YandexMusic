import { useEffect, useMemo, useState } from 'react';
import type { PracticeSource } from '../../types/database';
import type { Question } from '../../types/question';
import {
  clearActivePracticeSession,
  getProgressForQuestions,
  loadActivePracticeSession,
  recordQuestionAnswer,
  saveActivePracticeSession,
  toggleFavorite as toggleQuestionFavorite,
} from '../progress/progressService';

export function usePracticeSession(
  questions: Question[],
  source: PracticeSource,
) {
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentQuestion = questions[position];
  const finished = questions.length > 0 && position >= questions.length;
  const correctCount = useMemo(
    () =>
      questions.filter(
        (question) => answers[question.id] === question.correctAnswerId,
      ).length,
    [answers, questions],
  );

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadActivePracticeSession(),
      getProgressForQuestions(questions.map((question) => question.id)),
    ]).then(([stored, progress]) => {
      if (!active) return;
      setFavoriteIds(
        new Set(
          progress
            .filter((item) => item.isFavorite)
            .map((item) => item.questionId),
        ),
      );
      if (
        stored?.source === source &&
        stored.questionIds.join('|') ===
          questions.map((question) => question.id).join('|')
      ) {
        setPosition(stored.currentPosition);
        setAnswers(stored.answers);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [questions, source]);

  const answer = async (answerId: number) => {
    if (!currentQuestion || answers[currentQuestion.id] !== undefined || saving)
      return;
    setSaving(true);
    setError(null);
    const updatedAnswers = { ...answers, [currentQuestion.id]: answerId };
    setAnswers(updatedAnswers);
    try {
      await recordQuestionAnswer(currentQuestion, answerId, 'training');
      await saveActivePracticeSession({
        mode: 'practice',
        source,
        questionIds: questions.map((question) => question.id),
        answers: updatedAnswers,
        currentPosition: position,
        updatedAt: new Date().toISOString(),
      });
    } catch (cause: unknown) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось сохранить ответ',
      );
    } finally {
      setSaving(false);
    }
  };

  const next = async () => {
    const nextPosition = Math.min(position + 1, questions.length);
    setPosition(nextPosition);
    if (nextPosition >= questions.length && source !== 'daily') {
      await clearActivePracticeSession();
    } else {
      await saveActivePracticeSession({
        mode: 'practice',
        source,
        questionIds: questions.map((question) => question.id),
        answers,
        currentPosition: nextPosition,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const toggleFavorite = async () => {
    if (!currentQuestion) return;
    const favorite = await toggleQuestionFavorite(currentQuestion.id);
    setFavoriteIds((current) => {
      const updated = new Set(current);
      if (favorite) updated.add(currentQuestion.id);
      else updated.delete(currentQuestion.id);
      return updated;
    });
  };

  return {
    position,
    currentQuestion,
    selectedAnswerId: currentQuestion
      ? (answers[currentQuestion.id] ?? null)
      : null,
    isFavorite: currentQuestion ? favoriteIds.has(currentQuestion.id) : false,
    finished,
    correctCount,
    answers,
    loading,
    saving,
    answer,
    next,
    toggleFavorite,
    error,
  };
}
