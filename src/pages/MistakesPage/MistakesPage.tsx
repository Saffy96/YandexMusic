import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMistakeProgress } from '../../features/progress/progressService';
import type { QuestionProgress } from '../../types/database';
import { loadQuestionDatabase } from '../../utils/questions';

export function MistakesPage() {
  const [corrected, setCorrected] = useState(false);
  const [progress, setProgress] = useState<QuestionProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const database = loadQuestionDatabase();
  const load = useCallback(async () => {
    setLoading(true);
    setProgress(await getMistakeProgress(corrected));
    setLoading(false);
  }, [corrected]);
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
      <p className="text-sm font-bold uppercase tracking-widest text-orange-600">
        Повторение
      </p>
      <h1 className="mt-2 text-3xl font-black">Работа над ошибками</h1>
      <div className="mt-5 grid grid-cols-2 rounded-2xl bg-slate-200 p-1">
        <button
          type="button"
          onClick={() => setCorrected(false)}
          className={`min-h-11 rounded-xl font-bold ${!corrected ? 'bg-white shadow-sm' : 'text-slate-500'}`}
        >
          Текущие
        </button>
        <button
          type="button"
          onClick={() => setCorrected(true)}
          className={`min-h-11 rounded-xl font-bold ${corrected ? 'bg-white shadow-sm' : 'text-slate-500'}`}
        >
          Исправленные
        </button>
      </div>
      {!corrected && progress.length > 0 && (
        <Link
          to="/training/session?source=mistakes"
          className="btn-primary mt-5 w-full"
        >
          Тренировать все ошибки
        </Link>
      )}
      {loading ? (
        <div className="card mt-5 animate-pulse text-center">Загрузка…</div>
      ) : progress.length === 0 ? (
        <div className="card mt-5 text-center">
          <div className="text-4xl">✓</div>
          <h2 className="mt-3 text-xl font-black">Список пуст</h2>
          <p className="mt-1 text-slate-500">
            {corrected
              ? 'Исправленных вопросов пока нет.'
              : 'Ошибок пока нет — отличный результат.'}
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {progress.map((item) => {
            const question = questionsById.get(item.questionId);
            if (!question) return null;
            return (
              <Link
                key={item.questionId}
                to={`/training/session?source=mistakes&questionId=${item.questionId}`}
                className="card block py-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-orange-600">
                      Билет {question.ticketNumber} · Вопрос{' '}
                      {question.questionNumber}
                    </p>
                    <h2 className="mt-1 font-extrabold leading-snug">
                      {question.text}
                    </h2>
                  </div>
                  <span className="rounded-xl bg-red-50 px-2.5 py-1 font-black text-red-700">
                    ×{item.wrongAnswers}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                  <span>Верно после ошибки: {item.correctStreak}/3</span>
                  <span>
                    Последняя ошибка:{' '}
                    {item.lastWrongAt
                      ? new Date(item.lastWrongAt).toLocaleDateString('ru-RU')
                      : 'нет данных'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
