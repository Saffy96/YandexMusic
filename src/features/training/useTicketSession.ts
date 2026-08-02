import { useEffect, useMemo, useState } from 'react';
import {
  clearActiveTicketSession,
  getProgressForQuestions,
  loadActiveTicketSession,
  recordQuestionAnswer,
  saveActiveTicketSession,
  toggleFavorite as toggleQuestionFavorite,
} from '../progress/progressService';
import type { Question } from '../../types/question';

export function useTicketSession(questions: Question[], ticketNumber: number) {
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAnsweredQuestionId, setLastAnsweredQuestionId] = useState<
    string | null
  >(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const currentQuestion = questions[position];
  const selectedAnswerId = currentQuestion
    ? (answers[currentQuestion.id] ?? null)
    : null;
  const finished = questions.length > 0 && position >= questions.length;
  const correctCount = useMemo(
    () =>
      questions.filter(
        (question) => answers[question.id] === question.correctAnswerId,
      ).length,
    [answers, questions],
  );
  const answeredCount = Object.keys(answers).length;

  useEffect(() => {
    let active = true;
    async function restore() {
      const progress = await getProgressForQuestions(
        questions.map((question) => question.id),
      );
      const stored = await loadActiveTicketSession();
      if (!active) return;
      setFavoriteIds(
        new Set(
          progress
            .filter((record) => record.isFavorite)
            .map((record) => record.questionId),
        ),
      );
      if (
        stored?.ticketNumber === ticketNumber &&
        stored.questionIds.join('|') ===
          questions.map((question) => question.id).join('|')
      ) {
        setAnswers(stored.answers);
        setPosition(stored.currentPosition);
      } else {
        const answered = new Set(
          progress
            .filter((record) => record.totalAnswers > 0)
            .map((record) => record.questionId),
        );
        const firstUnanswered = questions.findIndex(
          (question) => !answered.has(question.id),
        );
        setPosition(firstUnanswered < 0 ? 0 : firstUnanswered);
        setAnswers({});
      }
      setLoading(false);
    }
    void restore().catch((cause: unknown) => {
      if (!active) return;
      setError(
        cause instanceof Error
          ? cause.message
          : 'Не удалось восстановить билет',
      );
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [questions, ticketNumber]);

  const answer = async (answerId: number) => {
    if (!currentQuestion || answers[currentQuestion.id] !== undefined || saving)
      return;
    const updatedAnswers = { ...answers, [currentQuestion.id]: answerId };
    setAnswers(updatedAnswers);
    setLastAnsweredQuestionId(currentQuestion.id);
    setSaving(true);
    setError(null);
    try {
      await recordQuestionAnswer(currentQuestion, answerId, 'ticket');
      await saveActiveTicketSession({
        mode: 'ticket',
        ticketNumber,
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
    setLastAnsweredQuestionId(null);
    const nextPosition = findNextUnansweredPosition(
      questions,
      answers,
      position,
    );
    if (nextPosition === -1) {
      setPosition(questions.length);
      await clearActiveTicketSession();
      return;
    }
    setPosition(nextPosition);
    await saveActiveTicketSession({
      mode: 'ticket',
      ticketNumber,
      questionIds: questions.map((question) => question.id),
      answers,
      currentPosition: nextPosition,
      updatedAt: new Date().toISOString(),
    });
  };

  const goTo = async (nextPosition: number) => {
    if (
      saving ||
      !Number.isInteger(nextPosition) ||
      nextPosition < 0 ||
      nextPosition >= questions.length ||
      nextPosition === position
    )
      return;
    setLastAnsweredQuestionId(null);
    setPosition(nextPosition);
    setError(null);
    try {
      await saveActiveTicketSession({
        mode: 'ticket',
        ticketNumber,
        questionIds: questions.map((question) => question.id),
        answers,
        currentPosition: nextPosition,
        updatedAt: new Date().toISOString(),
      });
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Не удалось сохранить позицию',
      );
    }
  };

  const restart = async () => {
    setPosition(0);
    setAnswers({});
    setLastAnsweredQuestionId(null);
    await clearActiveTicketSession();
  };

  const toggleFavorite = async () => {
    if (!currentQuestion) return;
    const isFavorite = await toggleQuestionFavorite(currentQuestion.id);
    setFavoriteIds((current) => {
      const updated = new Set(current);
      if (isFavorite) updated.add(currentQuestion.id);
      else updated.delete(currentQuestion.id);
      return updated;
    });
  };

  return {
    position,
    currentQuestion,
    selectedAnswerId,
    finished,
    correctCount,
    answeredCount,
    answers,
    loading,
    saving,
    error,
    answer,
    next,
    goTo,
    restart,
    isFavorite: currentQuestion ? favoriteIds.has(currentQuestion.id) : false,
    toggleFavorite,
    shouldAutoAdvance:
      currentQuestion?.id === lastAnsweredQuestionId &&
      selectedAnswerId !== null,
  };
}

export function findNextUnansweredPosition(
  questions: Question[],
  answers: Record<string, number>,
  currentPosition: number,
): number {
  for (let offset = 1; offset <= questions.length; offset += 1) {
    const position = (currentPosition + offset) % questions.length;
    const question = questions[position];
    if (question && answers[question.id] === undefined) return position;
  }
  return -1;
}
