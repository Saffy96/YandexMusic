import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { QuestionCard } from '../../components/QuestionCard/QuestionCard';
import { QuestionNextButton } from '../../components/QuestionNextButton/QuestionNextButton';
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
    <section className={session.selectedAnswerId !== null ? 'pb-20' : ''}>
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
      <div className="card my-3 p-3">
        <p className="mb-2 text-sm font-bold text-slate-600">
          Перейти к вопросу
        </p>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {questions.map((question, index) => {
            const answerId = session.answers[question.id];
            const answered = answerId !== undefined;
            const correct = answerId === question.correctAnswerId;
            const current = index === session.position;
            const answerState = correct
              ? ', отвечено верно'
              : ', допущена ошибка';
            return (
              <button
                key={question.id}
                type="button"
                disabled={session.saving}
                onClick={() => void session.goTo(index)}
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
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>Зелёный — верно</span>
          <span>Красный — ошибка</span>
          <span>Синий контур — текущий</span>
        </div>
      </div>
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
      {session.selectedAnswerId !== null && (
        <QuestionNextButton
          disabled={session.saving}
          onClick={() => void session.next()}
          label={
            session.saving
              ? 'Сохраняем…'
              : session.answeredCount === questions.length
                ? 'Показать результат'
                : 'Следующий вопрос'
          }
        />
      )}
    </section>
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
