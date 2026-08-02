import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { QuestionCard } from '../../components/QuestionCard/QuestionCard';
import { useTicketSession } from '../../features/training/useTicketSession';
import { useQuestionDatabase } from '../../features/questions/useQuestionDatabase';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import type { Question } from '../../types/question';
import { getTicketQuestions } from '../../utils/questions';

export function TicketPage() {
  const { ticketId } = useParams();
  const database = useQuestionDatabase();
  const ticketNumber = Number(ticketId);
  if (
    !Number.isInteger(ticketNumber) ||
    ticketNumber < 1 ||
    ticketNumber > 40
  ) {
    return <ErrorCard message="Билет не найден" />;
  }
  return (
    <TicketSession
      ticketNumber={ticketNumber}
      questions={getTicketQuestions(database.questions, ticketNumber)}
    />
  );
}

function TicketSession({
  questions,
  ticketNumber,
}: {
  questions: Question[];
  ticketNumber: number;
}) {
  const session = useTicketSession(questions, ticketNumber);
  const [navigationOpen, setNavigationOpen] = useState(false);
  useAutoAdvance(
    session.shouldAutoAdvance,
    session.saving,
    () => void session.next(),
  );
  useEffect(() => {
    if (!session.loading) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [session.loading, session.position]);
  if (session.loading) {
    return (
      <div className="card animate-pulse text-center text-slate-500">
        Восстанавливаем билет…
      </div>
    );
  }
  if (session.finished) {
    return (
      <section className="card text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-3xl">
          ✓
        </div>
        <h1 className="mt-5 text-3xl font-black">
          Билет {ticketNumber} завершён
        </h1>
        <p className="mt-2 text-lg text-slate-600">
          Правильных ответов:{' '}
          <strong>
            {session.correctCount} из {questions.length}
          </strong>
        </p>
        <button
          type="button"
          onClick={() => void session.restart()}
          className="btn-primary mt-6"
        >
          Пройти ещё раз
        </button>
      </section>
    );
  }
  if (!session.currentQuestion)
    return <ErrorCard message="В билете отсутствуют вопросы" />;
  return (
    <section className="pb-24">
      <div className="mb-3 flex items-center justify-between">
        <Link
          to="/tickets"
          className="tap-target rounded-xl px-2 font-bold text-slate-500"
        >
          ← Билеты
        </Link>
        <span className="font-extrabold">Билет {ticketNumber}</span>
      </div>
      <ProgressBar
        current={session.position}
        total={questions.length}
        completed={session.answeredCount}
      />
      <QuestionCard
        question={session.currentQuestion}
        selectedAnswerId={session.selectedAnswerId}
        onAnswer={(answerId) => void session.answer(answerId)}
        isFavorite={session.isFavorite}
        onToggleFavorite={() => void session.toggleFavorite()}
      />
      {session.error && (
        <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">
          {session.error}
        </p>
      )}
      {navigationOpen && (
        <QuestionNavigationSheet
          questions={questions}
          answers={session.answers}
          position={session.position}
          saving={session.saving}
          onClose={() => setNavigationOpen(false)}
          onSelect={(index) => {
            setNavigationOpen(false);
            void session.goTo(index);
          }}
        />
      )}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 px-4">
        <div className="mx-auto flex max-w-[720px] gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-card backdrop-blur">
          <button
            type="button"
            onClick={() => setNavigationOpen(true)}
            aria-expanded={navigationOpen}
            className={`tap-target pointer-events-auto rounded-xl border border-blue-200 px-4 text-sm font-black text-primary ${
              session.selectedAnswerId === null ? 'w-full' : 'shrink-0'
            }`}
          >
            Вопросы · {session.answeredCount}/{questions.length}
          </button>
          {session.selectedAnswerId !== null && (
            <button
              type="button"
              disabled={session.saving}
              onClick={() => void session.next()}
              className="btn-primary pointer-events-auto min-w-0 flex-1 disabled:opacity-60"
            >
              {session.saving
                ? 'Сохраняем…'
                : session.answeredCount === questions.length
                  ? 'Показать результат'
                  : 'Следующий вопрос'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function QuestionNavigationSheet({
  questions,
  answers,
  position,
  saving,
  onClose,
  onSelect,
}: {
  questions: Question[];
  answers: Record<string, number>;
  position: number;
  saving: boolean;
  onClose: () => void;
  onSelect: (position: number) => void;
}) {
  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/50"
        onClick={onClose}
        aria-label="Закрыть список вопросов"
      />
      <div className="absolute inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] max-h-[75vh] overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-4 pb-5 shadow-2xl sm:left-1/2 sm:max-w-[720px] sm:-translate-x-1/2">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-200" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Вопросы билета</h2>
            <p className="text-sm text-slate-500">
              Выберите вопрос для перехода
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tap-target rounded-full bg-slate-100 text-xl font-bold"
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {questions.map((question, index) => {
            const answerId = answers[question.id];
            const answered = answerId !== undefined;
            const correct = answerId === question.correctAnswerId;
            const current = index === position;
            const answerState = correct
              ? ', отвечено верно'
              : ', допущена ошибка';
            return (
              <button
                key={question.id}
                type="button"
                disabled={saving}
                onClick={() => onSelect(index)}
                aria-label={`Перейти к вопросу ${index + 1}${
                  answered ? answerState : ''
                }`}
                aria-current={current ? 'step' : undefined}
                className={`tap-target rounded-xl border text-sm font-black transition disabled:opacity-60 ${
                  answered
                    ? correct
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-red-300 bg-red-50 text-red-700'
                    : 'border-slate-200 bg-white text-slate-600'
                } ${current ? 'ring-2 ring-primary ring-offset-2' : ''}`}
              >
                {index + 1}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>Зелёный — верно</span>
          <span>Красный — ошибка</span>
          <span>Синий контур — текущий</span>
        </div>
      </div>
    </div>
  );
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div className="card">
      <h1 className="text-2xl font-black">{message}</h1>
      <Link className="btn-primary mt-5" to="/tickets">
        К списку билетов
      </Link>
    </div>
  );
}
