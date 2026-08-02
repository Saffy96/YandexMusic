import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getFavoriteProgress,
  toggleFavorite,
} from '../../features/progress/progressService';
import type { QuestionProgress } from '../../types/database';
import { loadQuestionDatabase } from '../../utils/questions';

export function FavoritesPage() {
  const database = loadQuestionDatabase();
  const [progress, setProgress] = useState<QuestionProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setProgress(await getFavoriteProgress());
    setLoading(false);
  }, []);
  useEffect(() => void load(), [load]);
  const questionsById = useMemo(
    () =>
      new Map(
        database.success
          ? database.questions.map((question) => [question.id, question])
          : [],
      ),
    [database],
  );
  if (!database.success)
    return <div className="card text-red-700">{database.message}</div>;
  return (
    <section>
      <p className="text-sm font-bold uppercase tracking-widest text-amber-600">
        Закладки
      </p>
      <h1 className="mt-2 text-3xl font-black">Избранное</h1>
      {progress.length > 0 && (
        <Link
          to="/training/session?source=favorites"
          className="btn-primary mt-5 w-full"
        >
          Тренировать всё избранное
        </Link>
      )}
      {loading ? (
        <div className="card mt-5 animate-pulse text-center">Загрузка…</div>
      ) : progress.length === 0 ? (
        <div className="card mt-5 text-center">
          <div className="text-4xl">☆</div>
          <h2 className="mt-3 text-xl font-black">Избранное пусто</h2>
          <p className="mt-1 text-slate-500">
            Добавляйте вопросы кнопкой со звездой.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {progress.map((item) => {
            const question = questionsById.get(item.questionId);
            if (!question) return null;
            return (
              <article key={item.questionId} className="card py-4">
                <p className="text-sm font-bold text-primary">
                  Билет {question.ticketNumber} · Вопрос{' '}
                  {question.questionNumber}
                </p>
                <h2 className="mt-1 font-extrabold leading-snug">
                  {question.text}
                </h2>
                <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                  <Link
                    to={`/training/session?source=favorites&questionId=${item.questionId}`}
                    className="min-h-11 rounded-xl bg-blue-50 px-3 py-2.5 text-center font-bold text-primary"
                  >
                    Открыть
                  </Link>
                  <button
                    type="button"
                    aria-label="Удалить из избранного"
                    onClick={() =>
                      void toggleFavorite(item.questionId).then(load)
                    }
                    className="tap-target rounded-xl text-2xl text-amber-500"
                  >
                    ★
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
