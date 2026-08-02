import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../db/database';
import {
  getTopicStatistics,
  sortTopicStatistics,
  type TopicSort,
  type TopicStatistic,
} from '../../features/topics/topicStatistics';
import { useQuestionDatabase } from '../../features/questions/useQuestionDatabase';

const sortLabels: Record<TopicSort, string> = {
  weakest: 'Самые слабые',
  strongest: 'Самые сильные',
  alphabetical: 'По алфавиту',
  'due-review': 'Пора повторить',
};

export function TopicsPage() {
  const { questions } = useQuestionDatabase();
  const [topics, setTopics] = useState<TopicStatistic[]>();
  const [mistakeIds, setMistakeIds] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<TopicSort>('weakest');
  const [expanded, setExpanded] = useState<{
    topic: string;
    mode: 'all' | 'mistakes';
  }>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    void Promise.all([
      getTopicStatistics(questions),
      db.questionProgress.toArray(),
    ])
      .then(([result, progress]) => {
        setTopics(result);
        setMistakeIds(
          new Set(
            progress
              .filter((item) => item.wrongAnswers > 0 && item.correctStreak < 3)
              .map((item) => item.questionId),
          ),
        );
      })
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : 'Не удалось загрузить темы',
        ),
      );
  }, [questions]);

  const displayedTopics = useMemo(
    () => (topics ? sortTopicStatistics(topics, sort) : []),
    [sort, topics],
  );
  const expandedQuestions = expanded
    ? questions.filter(
        (question) =>
          question.topics.includes(expanded.topic) &&
          (expanded.mode === 'all' || mistakeIds.has(question.id)),
      )
    : [];

  if (error) return <div className="card text-red-700">{error}</div>;
  if (!topics)
    return (
      <div className="card animate-pulse text-center">
        Считаем статистику тем…
      </div>
    );

  return (
    <section>
      <p className="text-sm font-bold uppercase tracking-widest text-violet-600">
        Подготовка по темам
      </p>
      <h1 className="mt-2 text-3xl font-black">Карта слабых тем</h1>
      <label className="mt-5 block font-bold">
        Сортировка
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as TopicSort)}
          className="mt-2 min-h-12 w-full rounded-2xl border-2 border-slate-200 bg-white px-4"
        >
          {Object.entries(sortLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-5 space-y-4">
        {displayedTopics.map((topic) => (
          <article key={topic.topic} className="card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black">{topic.topic}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Ответов: {topic.totalAnswers} · ошибок: {topic.wrongAnswers} ·
                  к повторению: {topic.dueReviewCount}
                </p>
              </div>
              {topic.accuracy !== null && (
                <strong className="text-2xl text-primary">
                  {topic.accuracy}%
                </strong>
              )}
            </div>
            {topic.accuracy === null && (
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-600">
                Недостаточно данных: отвечено {topic.answeredQuestions} из{' '}
                {topic.questionsCount} вопросов
              </p>
            )}
            {topic.lastAnsweredAt && (
              <p className="mt-2 text-xs text-slate-500">
                Последний ответ:{' '}
                {new Date(topic.lastAnsweredAt).toLocaleDateString('ru-RU')}
              </p>
            )}
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <Link
                className="btn-primary px-3 text-center text-sm"
                to={`/training/session?source=topic&topic=${encodeURIComponent(topic.topic)}`}
              >
                Тренировать тему
              </Link>
              <button
                type="button"
                className="min-h-12 rounded-2xl border-2 border-slate-200 px-3 text-sm font-bold"
                onClick={() =>
                  setExpanded({ topic: topic.topic, mode: 'mistakes' })
                }
              >
                Показать ошибки
              </button>
              <button
                type="button"
                className="min-h-12 rounded-2xl border-2 border-slate-200 px-3 text-sm font-bold"
                onClick={() => setExpanded({ topic: topic.topic, mode: 'all' })}
              >
                Все вопросы
              </button>
            </div>
            {expanded?.topic === topic.topic && (
              <div className="mt-5 border-t border-slate-200 pt-5">
                <div className="flex justify-between gap-3">
                  <h3 className="font-black">
                    {expanded.mode === 'mistakes'
                      ? 'Ошибки по теме'
                      : 'Все вопросы темы'}
                  </h3>
                  <button
                    type="button"
                    className="font-bold text-primary"
                    onClick={() => setExpanded(undefined)}
                  >
                    Закрыть
                  </button>
                </div>
                {expandedQuestions.length ? (
                  <ol className="mt-4 space-y-3">
                    {expandedQuestions.map((question) => (
                      <li
                        key={question.id}
                        className="rounded-xl bg-slate-50 p-3 text-sm"
                      >
                        Билет {question.ticketNumber}, вопрос{' '}
                        {question.questionNumber}: {question.text}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 text-slate-500">
                    Подходящих вопросов нет.
                  </p>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
