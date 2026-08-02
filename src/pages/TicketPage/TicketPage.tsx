import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { QuestionCard } from '../../components/QuestionCard/QuestionCard';
import { QuestionNextButton } from '../../components/QuestionNextButton/QuestionNextButton';
import { useTicketSession } from '../../features/training/useTicketSession';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import type { Question } from '../../types/question';
import {
  getTicketQuestions,
  loadQuestionDatabase,
} from '../../utils/questions';

export function TicketPage() {
  const { ticketId } = useParams();
  const database = loadQuestionDatabase();
  const ticketNumber = Number(ticketId);
  if (!database.success) {
    return <ErrorCard message={database.message} />;
  }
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
    session.selectedAnswerId !== null,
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
      <ProgressBar current={session.position} total={questions.length} />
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
              : session.position === questions.length - 1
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
