import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { QuestionCard } from '../../components/QuestionCard/QuestionCard';
import { QuestionNextButton } from '../../components/QuestionNextButton/QuestionNextButton';
import {
  calculateDailyTrainingSummary,
  createNextDailyTrainingPlan,
  getOrCreateDailyTrainingPlan,
} from '../../features/dailyTraining/dailyTrainingService';
import { clearActivePracticeSession } from '../../features/progress/progressService';
import { useQuestionDatabase } from '../../features/questions/useQuestionDatabase';
import { usePracticeSession } from '../../features/training/usePracticeSession';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import type { DailyTrainingPlan } from '../../types/database';

export function DailyTrainingPage() {
  const { questions } = useQuestionDatabase();
  const [plan, setPlan] = useState<DailyTrainingPlan>();
  const [error, setError] = useState<string>();
  const [creatingNew, setCreatingNew] = useState(false);
  useEffect(() => {
    void getOrCreateDailyTrainingPlan(questions)
      .then(setPlan)
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось собрать тренировку',
        ),
      );
  }, [questions]);
  const selectedQuestions = useMemo(() => {
    if (!plan) return [];
    const byId = new Map(questions.map((question) => [question.id, question]));
    return plan.questionIds.flatMap((id) => byId.get(id) ?? []);
  }, [plan, questions]);
  if (error) return <div className="card text-red-700">{error}</div>;
  if (!plan)
    return (
      <div className="card animate-pulse text-center">
        Собираем тренировку на сегодня…
      </div>
    );
  const startNewTraining = async () => {
    setCreatingNew(true);
    setError(undefined);
    try {
      const nextPlan = await createNextDailyTrainingPlan(
        questions,
        plan.questionIds,
      );
      await clearActivePracticeSession();
      setPlan(nextPlan);
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Не удалось собрать новую тренировку',
      );
    } finally {
      setCreatingNew(false);
    }
  };
  return (
    <DailyTrainingContent
      key={`${plan.createdAt}:${plan.questionIds.join('|')}`}
      plan={plan}
      questions={selectedQuestions}
      creatingNew={creatingNew}
      onStartNew={() => void startNewTraining()}
    />
  );
}

function DailyTrainingContent({
  plan,
  questions,
  creatingNew,
  onStartNew,
}: {
  plan: DailyTrainingPlan;
  questions: ReturnType<typeof useQuestionDatabase>['questions'];
  creatingNew: boolean;
  onStartNew: () => void;
}) {
  const session = usePracticeSession(questions, 'daily');
  useAutoAdvance(
    session.selectedAnswerId !== null,
    session.saving,
    () => void session.next(),
  );
  useEffect(() => {
    if (!session.loading) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [session.loading, session.position]);
  if (session.loading)
    return (
      <div className="card animate-pulse text-center">
        Восстанавливаем тренировку…
      </div>
    );
  if (session.finished) {
    const summary = calculateDailyTrainingSummary(
      plan,
      questions,
      session.answers,
    );
    return (
      <section className="card">
        <h1 className="text-3xl font-black">Тренировка завершена</h1>
        <p className="mt-4 font-bold">Сегодня вы:</p>
        <ul className="mt-2 space-y-2 text-slate-600">
          <li>— исправили {summary.fixedMistakes} ошибок;</li>
          <li>— изучили {summary.learnedNew} новых вопросов;</li>
          <li>— повторили {summary.reviewed} вопросов;</li>
          {summary.improvedTopic && (
            <li>— улучшили тему «{summary.improvedTopic}».</li>
          )}
        </ul>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={creatingNew}
            onClick={onStartNew}
            className="btn-primary disabled:opacity-60"
          >
            {creatingNew ? 'Собираем вопросы…' : 'Новая тренировка'}
          </button>
          <Link
            to="/training"
            className="tap-target grid place-items-center rounded-xl border border-slate-200 font-bold text-slate-600"
          >
            К тренировкам
          </Link>
        </div>
      </section>
    );
  }
  if (!session.currentQuestion)
    return <div className="card">Вопросы не найдены.</div>;
  return (
    <section className={session.selectedAnswerId !== null ? 'pb-20' : ''}>
      <p className="text-sm font-bold uppercase tracking-widest text-violet-600">
        Тренировка на сегодня ·{' '}
        {reasonLabel(plan.reasons[session.currentQuestion.id])}
      </p>
      <ProgressBar current={session.position} total={questions.length} />
      <QuestionCard
        question={session.currentQuestion}
        selectedAnswerId={session.selectedAnswerId}
        onAnswer={(answerId) => void session.answer(answerId)}
        isFavorite={session.isFavorite}
        onToggleFavorite={() => void session.toggleFavorite()}
      />
      {session.error && (
        <p className="mt-3 rounded-xl bg-red-50 p-3 text-red-700">
          {session.error}
        </p>
      )}
      {session.selectedAnswerId !== null && (
        <QuestionNextButton
          disabled={session.saving}
          onClick={() => void session.next()}
          label={
            session.position === questions.length - 1
              ? 'Показать итог'
              : 'Следующий вопрос'
          }
        />
      )}
    </section>
  );
}

function reasonLabel(reason: DailyTrainingPlan['reasons'][string] | undefined) {
  if (reason === 'mistake') return 'работа над ошибкой';
  if (reason === 'due-review') return 'пора повторить';
  if (reason === 'weak-topic') return 'слабая тема';
  return 'новый вопрос';
}
