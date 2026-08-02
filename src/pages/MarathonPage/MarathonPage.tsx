import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { QuestionCard } from '../../components/QuestionCard/QuestionCard';
import { QuestionNextButton } from '../../components/QuestionNextButton/QuestionNextButton';
import { useMarathon } from '../../features/marathon/useMarathon';
import { useQuestionDatabase } from '../../features/questions/useQuestionDatabase';

export function MarathonPage() {
  const { questions } = useQuestionDatabase();
  const marathon = useMarathon(questions);
  const [skipAnswered, setSkipAnswered] = useState(true);
  const [resetOpen, setResetOpen] = useState(false);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [marathon.session?.currentPosition]);

  if (marathon.loading)
    return (
      <div className="card animate-pulse text-center">
        Восстанавливаем марафон…
      </div>
    );
  if (!marathon.session) {
    return (
      <section className="card">
        <p className="text-sm font-bold uppercase tracking-widest text-emerald-600">
          Большая тренировка
        </p>
        <h1 className="mt-2 text-3xl font-black">Марафон 800</h1>
        <p className="mt-3 text-slate-600">
          Все вопросы базы в случайном порядке. Позиция и ответы сохраняются
          после каждого действия.
        </p>
        {marathon.error && (
          <p className="mt-4 text-red-700">{marathon.error}</p>
        )}
        <button
          type="button"
          className="btn-primary mt-6 w-full"
          onClick={() => void marathon.start()}
        >
          Начать марафон
        </button>
      </section>
    );
  }

  const total = marathon.session.questionIds.length;
  const completed = marathon.session.currentPosition >= total;
  const progress = total
    ? ((marathon.answeredCount / total) * 100).toFixed(1)
    : '0,0';
  if (completed) {
    return (
      <section className="card text-center">
        <h1 className="text-3xl font-black">Марафон завершён</h1>
        <p className="mt-3 text-lg">Правильно: {marathon.correctCount}</p>
        <p className="text-lg">Ошибки: {marathon.wrongCount}</p>
        <button
          type="button"
          className="mt-6 min-h-12 rounded-2xl bg-red-600 px-5 font-bold text-white"
          onClick={() => setResetOpen(true)}
        >
          Сбросить марафон
        </button>
        <ResetDialog
          open={resetOpen}
          close={() => setResetOpen(false)}
          reset={() => void marathon.reset()}
        />
      </section>
    );
  }
  if (!marathon.currentQuestion)
    return (
      <div className="card text-red-700">
        Вопрос марафона отсутствует в базе.
      </div>
    );

  return (
    <section className={marathon.selectedAnswerId !== null ? 'pb-20' : ''}>
      <div className="card py-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-500">Прогресс марафона</p>
            <strong>
              {marathon.answeredCount} из {total}
            </strong>
          </div>
          <span className="font-black text-primary">
            {progress.replace('.', ',')}%
          </span>
        </div>
        <ProgressBar current={marathon.answeredCount} total={total} />
        <div className="mt-3 flex justify-between text-sm text-slate-600">
          <span>Правильно: {marathon.correctCount}</span>
          <span>Ошибки: {marathon.wrongCount}</span>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={skipAnswered}
            onChange={(event) => setSkipAnswered(event.target.checked)}
          />
          Пропускать уже пройденные вопросы
        </label>
      </div>
      <QuestionCard
        question={marathon.currentQuestion}
        selectedAnswerId={marathon.selectedAnswerId}
        onAnswer={(answerId) => void marathon.answer(answerId)}
      />
      {marathon.error && (
        <p className="mt-3 rounded-xl bg-red-50 p-3 text-red-700">
          {marathon.error}
        </p>
      )}
      {marathon.selectedAnswerId !== null && (
        <QuestionNextButton
          disabled={marathon.saving}
          onClick={() => void marathon.next(skipAnswered)}
          label={
            marathon.session.currentPosition === total - 1
              ? 'Показать итог'
              : 'Следующий вопрос'
          }
        />
      )}
      <button
        type="button"
        className="mt-5 min-h-12 w-full rounded-2xl text-sm font-bold text-red-600"
        onClick={() => setResetOpen(true)}
      >
        Сбросить марафон
      </button>
      <ResetDialog
        open={resetOpen}
        close={() => setResetOpen(false)}
        reset={() => void marathon.reset()}
      />
    </section>
  );
}

function ResetDialog({
  open,
  close,
  reset,
}: {
  open: boolean;
  close: () => void;
  reset: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      title="Сбросить марафон?"
      message="Будут удалены только порядок, позиция и ответы марафона. Общая статистика сохранится."
      confirmLabel="Сбросить марафон"
      onCancel={close}
      onConfirm={reset}
    />
  );
}
