import { Link } from 'react-router-dom';

export function TrainingPage() {
  return (
    <section>
      <p className="text-sm font-bold uppercase tracking-widest text-violet-600">
        Обучение
      </p>
      <h1 className="mt-2 text-3xl font-black">Выберите тренировку</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link
          to="/mistakes"
          className="card min-h-40 transition hover:-translate-y-1"
        >
          <span className="grid size-11 place-items-center rounded-2xl bg-red-500 text-xl text-white">
            !
          </span>
          <h2 className="mt-4 text-xl font-black">Работа над ошибками</h2>
          <p className="mt-1 text-slate-500">
            Исправляйте вопросы тремя верными ответами подряд.
          </p>
        </Link>
        <Link
          to="/favorites"
          className="card min-h-40 transition hover:-translate-y-1"
        >
          <span className="grid size-11 place-items-center rounded-2xl bg-amber-500 text-xl text-white">
            ★
          </span>
          <h2 className="mt-4 text-xl font-black">Избранное</h2>
          <p className="mt-1 text-slate-500">Повторяйте сохранённые вопросы.</p>
        </Link>
      </div>
    </section>
  );
}
