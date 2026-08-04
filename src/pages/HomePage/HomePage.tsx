import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../db/database';
import { useStatistics } from '../../hooks/useStatistics';
import { useQuestionDatabase } from '../../features/questions/useQuestionDatabase';
import type { Question } from '../../types/question';
import { useReadiness } from '../../features/readiness/useReadiness';
import {
  getQuestionGroups,
  type QuestionGroup,
} from '../../features/topics/questionGroups';

const modes = [
  {
    to: '/training/today',
    title: 'Тренировка на сегодня',
    text: 'Около 20 вопросов по вашему текущему прогрессу',
    color: 'bg-violet-600',
  },
  {
    to: '/topics',
    title: 'Слабые темы',
    text: 'Точность и вопросы к повторению по темам',
    color: 'bg-cyan-600',
  },
  {
    to: '/marathon',
    title: 'Марафон 800',
    text: 'Пройдите всю базу с сохранением позиции',
    color: 'bg-emerald-600',
  },
  {
    to: '/tickets',
    title: 'Билеты',
    text: '40 билетов категории ABM',
    color: 'bg-blue-600',
  },
  {
    to: '/training',
    title: 'Обучение',
    text: 'Выберите режим подготовки',
    color: 'bg-violet-600',
  },
  {
    to: '/exam',
    title: 'Экзамен',
    text: '20 вопросов за 20 минут',
    color: 'bg-orange-500',
  },
  {
    to: '/mistakes',
    title: 'Ошибки',
    text: 'Закрепите сложные вопросы',
    color: 'bg-red-500',
  },
  {
    to: '/favorites',
    title: 'Избранное',
    text: 'Ваши сохранённые вопросы',
    color: 'bg-amber-500',
  },
  {
    to: '/statistics',
    title: 'Статистика',
    text: 'Динамика подготовки',
    color: 'bg-emerald-600',
  },
];

export function HomePage() {
  const { questions } = useQuestionDatabase();
  return <HomeContent questions={questions} />;
}

function HomeContent({ questions }: { questions: Question[] }) {
  const { statistics } = useStatistics(questions);
  const { readiness, error: readinessError } = useReadiness(questions);
  const [questionGroups, setQuestionGroups] = useState<QuestionGroup[]>(() =>
    getQuestionGroups(questions),
  );
  useEffect(() => {
    let active = true;
    void db.questionProgress
      .toArray()
      .then((progress) => {
        if (active) setQuestionGroups(getQuestionGroups(questions, progress));
      })
      .catch(() => {
        if (active) setQuestionGroups(getQuestionGroups(questions));
      });
    return () => {
      active = false;
    };
  }, [questions]);
  const totalQuestions = questions.length || 800;
  const studiedPercent = statistics
    ? Math.round((statistics.studiedQuestions / totalQuestions) * 100)
    : 0;
  return (
    <section>
      <p className="text-sm font-bold uppercase tracking-widest text-primary">
        Категория ABM
      </p>
      <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
        Готовьтесь уверенно
      </h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed text-slate-600">
        Все 40 билетов, экзамен и умное повторение ошибок работают без аккаунта.
      </p>
      <div className="card mt-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm font-bold text-slate-500">
              Пройдено хотя бы раз
            </p>
            <strong className="text-3xl">
              {statistics?.studiedQuestions ?? 0} из {totalQuestions}
            </strong>
          </div>
          <span className="text-xl font-black text-primary">
            {studiedPercent}%
          </span>
        </div>
        <div className="mt-4 h-3 rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${studiedPercent}%` }}
          />
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Закреплено: <strong>{statistics?.learnedQuestions ?? 0}</strong>.
          Вопрос закрепляется после 5 правильных ответов подряд.
        </p>
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div>
            <strong className="block text-xl">
              {statistics?.currentMistakes ?? 0}
            </strong>
            <span className="text-xs text-slate-500">Ошибок</span>
          </div>
          <div>
            <strong className="block text-xl">
              {statistics?.favorites ?? 0}
            </strong>
            <span className="text-xs text-slate-500">Избранных</span>
          </div>
          <div>
            <strong className="block text-xl">
              {statistics?.passedExams ?? 0}
            </strong>
            <span className="text-xs text-slate-500">Экзаменов</span>
          </div>
        </div>
      </div>
      <div className="card mt-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-500">
              Готовность к экзамену
            </p>
            <strong className="text-3xl">{readiness?.score ?? 0}%</strong>
          </div>
          <Link to="/topics" className="font-bold text-primary">
            Подробнее
          </Link>
        </div>
        <div className="mt-4 h-3 rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-violet-600"
            style={{ width: `${readiness?.score ?? 0}%` }}
          />
        </div>
        {readiness && (
          <div className="mt-4 space-y-2 text-sm text-slate-600">
            {readiness.strongestTopic && (
              <p>
                Сильная сторона: {readiness.strongestTopic.topic} —{' '}
                {readiness.strongestTopic.accuracy}%
              </p>
            )}
            {readiness.weakestTopic && (
              <p>
                Повторить: {readiness.weakestTopic.topic} —{' '}
                {readiness.weakestTopic.accuracy}%
              </p>
            )}
            <p>
              До уверенной готовности осталось исправить{' '}
              {readiness.mistakesToFix} вопросов.
            </p>
          </div>
        )}
        {readinessError && (
          <p className="mt-3 text-sm text-red-700">{readinessError}</p>
        )}
        <p className="mt-4 text-xs text-slate-500">
          Индекс является ориентировочной оценкой подготовки и не гарантирует
          сдачу экзамена.
        </p>
      </div>
      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        {modes.map((mode) => (
          <Link
            key={mode.to}
            to={mode.to}
            className="card group min-h-40 transition hover:-translate-y-1"
          >
            <span
              className={`grid size-11 place-items-center rounded-2xl text-xl text-white ${mode.color}`}
            >
              →
            </span>
            <h2 className="mt-4 text-xl font-extrabold">{mode.title}</h2>
            <p className="mt-1 text-slate-500">{mode.text}</p>
          </Link>
        ))}
      </div>
      <div className="mt-10">
        <p className="text-sm font-bold uppercase tracking-widest text-cyan-700">
          Все вопросы по группам
        </p>
        <h2 className="mt-2 text-2xl font-black">Подготовка по темам</h2>
        <p className="mt-2 text-slate-600">
          Выберите группу, чтобы последовательно пройти все вопросы по теме.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {questionGroups.map((group) => (
            <Link
              key={group.name}
              to={`/training/session?source=topic&topic=${encodeURIComponent(group.name)}`}
              className="flex min-h-20 items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 transition hover:border-cyan-500 hover:bg-cyan-50"
            >
              <span className="min-w-0">
                <span className="block font-bold leading-snug">
                  {group.name}
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  Решено: {group.answeredQuestions} из {group.questionsCount}
                  {' · '}
                  <span
                    className={
                      group.wrongAnswers > 0 ? 'text-red-600' : undefined
                    }
                  >
                    Ошибок: {group.wrongAnswers}
                  </span>
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-cyan-100 px-2.5 py-1 text-sm font-black text-cyan-800">
                {group.questionsCount}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
