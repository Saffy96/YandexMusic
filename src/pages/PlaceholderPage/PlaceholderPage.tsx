import { Link } from 'react-router-dom';

export function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="card text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-blue-50 text-2xl">
        🚧
      </div>
      <h1 className="mt-4 text-2xl font-black">{title}</h1>
      <p className="mt-2 text-slate-500">
        Этот раздел будет реализован на следующем профильном этапе.
      </p>
      <Link to="/" className="btn-primary mt-6">
        На главную
      </Link>
    </section>
  );
}
