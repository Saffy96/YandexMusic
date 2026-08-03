import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  clearExamSession,
  finishExamSession,
  loadExamSession,
  saveExamSession,
} from '../features/exam/examService';
import { useExamStore } from '../store/examStore';
import type {
  ActiveExamSession,
  ExamFailureReason,
  ExamFinishReason,
} from '../types/database';
import type { Question } from '../types/question';
import {
  analyzeMainExamResult,
  buildExamAnswers,
  calculateAdditionalResult,
  EXAM_DURATION_SECONDS,
  selectAdditionalQuestions,
  selectExamQuestions,
  shouldFinishExamImmediately,
} from '../utils/exam';

export function useExam(allQuestions: Question[]) {
  const navigate = useNavigate();
  const session = useExamStore((state) => state.session);
  const setSession = useExamStore((state) => state.setSession);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(
    EXAM_DURATION_SECONDS,
  );
  const [pendingAnswer, setPendingAnswer] = useState<{
    questionId: string;
    answerId: number;
  } | null>(null);
  const processingRef = useRef(false);
  const latestSessionRef = useRef<ActiveExamSession | null>(session);
  const questionsById = useMemo(
    () => new Map(allQuestions.map((question) => [question.id, question])),
    [allQuestions],
  );
  const mainQuestions = useMemo(
    () =>
      session?.mainQuestionIds.flatMap((id) => questionsById.get(id) ?? []) ??
      [],
    [questionsById, session?.mainQuestionIds],
  );
  const additionalQuestions = useMemo(
    () =>
      session?.additionalQuestionIds.flatMap(
        (id) => questionsById.get(id) ?? [],
      ) ?? [],
    [questionsById, session?.additionalQuestionIds],
  );
  const examQuestions =
    session?.stage === 'additional' ? additionalQuestions : mainQuestions;
  const currentAnswers =
    session?.stage === 'additional'
      ? session.additionalAnswers
      : session?.mainAnswers;

  const complete = useCallback(
    async (
      targetSession: ActiveExamSession,
      passed: boolean,
      finishReason: ExamFinishReason,
      failureReason?: ExamFailureReason,
      includeUnanswered = true,
    ) => {
      const attemptId = await finishExamSession(
        targetSession,
        allQuestions,
        passed,
        finishReason,
        failureReason,
        includeUnanswered,
      );
      latestSessionRef.current = null;
      setPendingAnswer(null);
      setSession(null);
      navigate(`/exam/result/${attemptId}`, { replace: true });
    },
    [allQuestions, navigate, setSession],
  );

  const processMain = useCallback(
    async (
      targetSession: ActiveExamSession,
      finishReason: ExamFinishReason,
    ) => {
      const questions = targetSession.mainQuestionIds.flatMap(
        (id) => questionsById.get(id) ?? [],
      );
      const result = analyzeMainExamResult(
        buildExamAnswers(questions, targetSession.mainAnswers),
      );
      if (result.status === 'passed') {
        await complete(targetSession, true, finishReason);
        return;
      }
      if (result.status === 'failed') {
        await complete(targetSession, false, finishReason, result.reason);
        return;
      }
      const wrongQuestions = result.wrongAnswers.flatMap(
        (answer) => questionsById.get(answer.questionId) ?? [],
      );
      const additional = selectAdditionalQuestions(
        allQuestions,
        targetSession.mainQuestionIds,
        wrongQuestions,
      );
      const startedAt = new Date();
      const updated: ActiveExamSession = {
        ...targetSession,
        stage: 'additional',
        status: 'additional-required',
        stageStartedAt: startedAt.toISOString(),
        mainFinishedAt: startedAt.toISOString(),
        expiresAt: new Date(
          startedAt.getTime() + result.additionalDurationSeconds * 1000,
        ).toISOString(),
        additionalQuestionIds: additional.questions.map(
          (question) => question.id,
        ),
        additionalAnswers: {},
        currentPosition: 0,
        remainingSeconds: result.additionalDurationSeconds,
        additionalSelectionMode: additional.selectionMode,
        requestedTopics: additional.requestedTopics,
        updatedAt: startedAt.toISOString(),
      };
      await saveExamSession(updated);
      latestSessionRef.current = updated;
      setPendingAnswer(null);
      setRemainingSeconds(result.additionalDurationSeconds);
      setSession(updated);
      processingRef.current = false;
    },
    [allQuestions, complete, questionsById, setSession],
  );

  const finishStage = useCallback(
    async (
      targetSession: ActiveExamSession,
      finishReason: ExamFinishReason = 'user-finished',
    ) => {
      if (processingRef.current) return;
      processingRef.current = true;
      setError(null);
      try {
        const latestSession = latestSessionRef.current;
        const sessionToFinish =
          latestSession?.sessionId === targetSession.sessionId
            ? latestSession
            : targetSession;
        if (sessionToFinish.stage === 'main') {
          await processMain(sessionToFinish, finishReason);
          return;
        }
        const questions = sessionToFinish.additionalQuestionIds.flatMap(
          (id) => questionsById.get(id) ?? [],
        );
        const result = calculateAdditionalResult(
          buildExamAnswers(questions, sessionToFinish.additionalAnswers),
        );
        await complete(
          sessionToFinish,
          result.status === 'passed',
          finishReason,
          result.status === 'failed' ? result.reason : undefined,
        );
      } catch (cause: unknown) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось завершить экзамен',
        );
        processingRef.current = false;
      }
    },
    [complete, processMain, questionsById],
  );

  useEffect(() => {
    let active = true;
    void loadExamSession()
      .then(async (stored) => {
        if (!active || !stored) return;
        latestSessionRef.current = stored;
        setSession(stored);
        const remaining = Math.max(
          0,
          Math.ceil((new Date(stored.expiresAt).getTime() - Date.now()) / 1000),
        );
        setRemainingSeconds(remaining);
        if (remaining === 0) await finishStage(stored, 'timer-expired');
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
  }, [finishStage, setSession]);

  useEffect(() => {
    if (!session) return;
    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(session.expiresAt).getTime() - Date.now()) / 1000),
      );
      setRemainingSeconds(remaining);
      if (remaining === 0) void finishStage(session, 'timer-expired');
    };
    updateTimer();
    const interval = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(interval);
  }, [finishStage, session]);

  const start = async () => {
    setError(null);
    setPendingAnswer(null);
    processingRef.current = false;
    const selected = selectExamQuestions(allQuestions);
    const startedAt = new Date();
    const newSession: ActiveExamSession = {
      sessionId: crypto.randomUUID(),
      mode: 'exam',
      stage: 'main',
      status: 'in-progress',
      startedAt: startedAt.toISOString(),
      stageStartedAt: startedAt.toISOString(),
      expiresAt: new Date(
        startedAt.getTime() + EXAM_DURATION_SECONDS * 1000,
      ).toISOString(),
      mainQuestionIds: selected.map((question) => question.id),
      additionalQuestionIds: [],
      mainAnswers: {},
      additionalAnswers: {},
      currentPosition: 0,
      remainingSeconds: EXAM_DURATION_SECONDS,
      updatedAt: startedAt.toISOString(),
    };
    await saveExamSession(newSession);
    latestSessionRef.current = newSession;
    setRemainingSeconds(EXAM_DURATION_SECONDS);
    setSession(newSession);
  };

  const answer = (answerId: number) => {
    if (
      !session ||
      currentAnswers?.[examQuestions[session.currentPosition]?.id ?? ''] !==
        undefined
    )
      return;
    const question = examQuestions[session.currentPosition];
    if (!question) return;
    setPendingAnswer({ questionId: question.id, answerId });
  };

  const next = async () => {
    if (!session) return;
    const question = examQuestions[session.currentPosition];
    if (!question) return;
    const confirmedAnswerId = currentAnswers?.[question.id];
    const pendingAnswerId =
      pendingAnswer?.questionId === question.id
        ? pendingAnswer.answerId
        : undefined;

    if (confirmedAnswerId !== undefined || pendingAnswerId === undefined) {
      if (session.currentPosition < examQuestions.length - 1) {
        await goTo(session.currentPosition + 1);
      }
      return;
    }

    const answerId = pendingAnswerId;
    const stageAnswers = { ...currentAnswers, [question.id]: answerId };
    const nextPosition = Math.min(
      session.currentPosition + 1,
      examQuestions.length - 1,
    );
    const updated: ActiveExamSession = {
      ...session,
      ...(session.stage === 'main'
        ? { mainAnswers: stageAnswers }
        : { additionalAnswers: stageAnswers }),
      currentPosition: nextPosition,
      remainingSeconds,
      updatedAt: new Date().toISOString(),
    };
    setPendingAnswer(null);
    latestSessionRef.current = updated;
    setSession(updated);
    await saveExamSession(updated);
    if (
      shouldFinishExamImmediately(
        session.stage,
        answerId === question.correctAnswerId,
      )
    ) {
      processingRef.current = true;
      try {
        await complete(
          updated,
          false,
          'automatic-failure',
          'additional-error',
          false,
        );
      } catch (cause: unknown) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось завершить экзамен',
        );
        processingRef.current = false;
      }
      return;
    }
    if (Object.keys(stageAnswers).length === examQuestions.length) {
      await finishStage(updated, 'all-answered');
    }
  };

  const goTo = async (position: number) => {
    if (!session || position < 0 || position >= examQuestions.length) return;
    setPendingAnswer(null);
    const updated = {
      ...session,
      currentPosition: position,
      remainingSeconds,
      updatedAt: new Date().toISOString(),
    };
    latestSessionRef.current = updated;
    setSession(updated);
    await saveExamSession(updated);
  };

  const discard = async () => {
    await clearExamSession();
    latestSessionRef.current = null;
    setPendingAnswer(null);
    setSession(null);
  };

  const currentQuestion = session
    ? examQuestions[session.currentPosition]
    : undefined;
  const confirmedAnswerId = currentQuestion
    ? currentAnswers?.[currentQuestion.id]
    : undefined;
  const pendingAnswerId =
    currentQuestion && pendingAnswer?.questionId === currentQuestion.id
      ? pendingAnswer.answerId
      : null;

  return {
    session,
    examQuestions,
    currentAnswers: currentAnswers ?? {},
    currentQuestion,
    selectedAnswerId: confirmedAnswerId ?? pendingAnswerId,
    currentAnswerConfirmed: confirmedAnswerId !== undefined,
    hasPendingAnswer: pendingAnswerId !== null,
    remainingSeconds,
    loading,
    error,
    start,
    answer,
    next,
    goTo,
    finish: session ? () => finishStage(session) : async () => undefined,
    discard,
  };
}
