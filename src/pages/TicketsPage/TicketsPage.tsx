import { TicketCard } from '../../components/TicketCard/TicketCard';
import { useTicketProgress } from '../../hooks/useTicketProgress';
import { loadQuestionDatabase } from '../../utils/questions';

export function TicketsPage() {
  const database = loadQuestionDatabase();
  if (!database.success) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 font-semibold text-red-800">
        {database.message}
      </div>
    );
  }
  return <TicketsContent questions={database.questions} />;
}

function TicketsContent({
  questions,
}: {
  questions: Extract<
    ReturnType<typeof loadQuestionDatabase>,
    { success: true }
  >['questions'];
}) {
  const { summaries, loading } = useTicketProgress(questions);
  return (
    <section>
      <p className="text-sm font-bold uppercase tracking-widest text-primary">
        Категория ABM
      </p>
      <h1 className="mt-2 text-3xl font-black">40 экзаменационных билетов</h1>
      <p className="mt-2 text-slate-500">По 20 вопросов в каждом билете</p>
      {loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-48 animate-pulse rounded-3xl bg-slate-200"
            />
          ))}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {summaries.map((summary) => (
            <TicketCard key={summary.ticketNumber} summary={summary} />
          ))}
        </div>
      )}
    </section>
  );
}
