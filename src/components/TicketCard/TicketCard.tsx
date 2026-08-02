import { Link } from 'react-router-dom';
import type { TicketProgressSummary } from '../../hooks/useTicketProgress';

const statusLabels = {
  'not-started': 'Не начат',
  'in-progress': 'В процессе',
  completed: 'Завершён',
} as const;

export function TicketCard({ summary }: { summary: TicketProgressSummary }) {
  return (
    <Link
      to={`/tickets/${summary.ticketNumber}`}
      className="card block transition hover:-translate-y-1 hover:border-blue-300"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xl font-black">Билет {summary.ticketNumber}</p>
          <p className="mt-1 text-sm font-semibold text-slate-500">
            {statusLabels[summary.status]}
          </p>
        </div>
        <span className="rounded-xl bg-blue-50 px-2.5 py-1 text-sm font-black text-primary">
          Пройдено {summary.percentage}%
        </span>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${summary.percentage}%` }}
        />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
        <span className="rounded-xl bg-slate-50 p-2">
          <strong className="block text-base text-ink">
            {summary.answered}
          </strong>
          ответов
        </span>
        <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
          <strong className="block text-base">{summary.correct}</strong>верно
        </span>
        <span className="rounded-xl bg-red-50 p-2 text-red-700">
          <strong className="block text-base">{summary.mistakes}</strong>
          повторить
        </span>
      </div>
    </Link>
  );
}
