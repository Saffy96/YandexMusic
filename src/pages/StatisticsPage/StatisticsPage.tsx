import { useStatistics } from '../../hooks/useStatistics';
import { useQuestionDatabase } from '../../features/questions/useQuestionDatabase';
import type { Question } from '../../types/question';
import { formatExamDuration } from '../../utils/exam';

export function StatisticsPage() {
  const { questions } = useQuestionDatabase();
  return <StatisticsContent questions={questions} />;
}

function StatisticsContent({ questions }: { questions: Question[] }) {
  const { statistics, error } = useStatistics(questions);
  if (error) return <div className="card text-red-700">{error}</div>;
  if (!statistics)
    return (
      <div className="card animate-pulse text-center">Считаем статистику…</div>
    );
  const maxActivity = Math.max(
    1,
    ...statistics.activity.map((item) => item.answers),
  );
  const metrics = [
    ['Всего ответов', statistics.totalAnswers],
    ['Правильных', `${statistics.accuracy}%`],
    [
      'Пройдено хотя бы раз',
      `${statistics.studiedQuestions} из ${questions.length}`,
    ],
    ['Закреплено', `${statistics.learnedQuestions} из ${questions.length}`],
    ['Текущих ошибок', statistics.currentMistakes],
    ['Исправлено', statistics.correctedMistakes],
    ['Сдано экзаменов', statistics.passedExams],
    ['Не сдано', statistics.failedExams],
    ['Средний экзамен', `${statistics.averageExamResult}/20`],
    ['Среднее время', formatExamDuration(statistics.averageExamSeconds)],
  ];
  return (
    <section>
      <p className="text-sm font-bold uppercase tracking-widest text-primary">
        Ваш прогресс
      </p>
      <h1 className="mt-2 text-3xl font-black">Статистика</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {metrics.map(([label, value]) => (
          <div key={label} className="card p-4">
            <strong className="block text-2xl">{value}</strong>
            <span className="text-sm text-slate-500">{label}</span>
          </div>
        ))}
      </div>
      <div className="card mt-4 text-sm leading-relaxed text-slate-600">
        <p>
          <strong>Пройдено хотя бы раз</strong> — вопросы, на которые вы уже
          отвечали. <strong>Закреплено</strong> — вопросы с 5 правильными
          ответами подряд.
        </p>
        <p className="mt-2">
          Ошибка считается исправленной после 3 правильных ответов подряд.
        </p>
      </div>
      <section className="card mt-6">
        <h2 className="text-xl font-black">Активность за 7 дней</h2>
        <div className="mt-5 flex h-40 items-end gap-2">
          {statistics.activity.map((item) => (
            <div
              key={item.date}
              className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"
            >
              <span className="text-xs font-bold">{item.answers}</span>
              <div
                className="w-full rounded-t-lg bg-primary"
                style={{
                  height: `${Math.max(4, (item.answers / maxActivity) * 105)}px`,
                }}
              />
              <span className="text-[11px] text-slate-500">
                {item.date.slice(8)}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-7">
        <h2 className="text-xl font-black">По билетам</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {statistics.tickets.map((item) => (
            <div key={item.label} className="rounded-2xl bg-white p-3">
              <div className="flex justify-between font-bold">
                <span>{item.label}</span>
                <span>{item.accuracy}%</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-500"
                  style={{ width: `${item.accuracy}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Отвечено: {item.answered}/20
              </p>
            </div>
          ))}
        </div>
      </section>
      {statistics.topics.length > 0 && (
        <section className="mt-7">
          <h2 className="text-xl font-black">По темам</h2>
          <div className="mt-3 space-y-2">
            {statistics.topics.map((item) => (
              <div key={item.label} className="rounded-2xl bg-white p-3">
                <div className="flex gap-3">
                  <span className="min-w-0 flex-1 truncate font-bold">
                    {item.label}
                  </span>
                  <span>{item.accuracy}%</span>
                </div>
                <p className="text-xs text-slate-500">
                  Отвечено вопросов: {item.answered}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
