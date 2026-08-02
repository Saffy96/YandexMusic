import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { QuestionCard } from '../../components/QuestionCard/QuestionCard';
import { QuestionNextButton } from '../../components/QuestionNextButton/QuestionNextButton';
import {
  getFavoriteProgress,
  getMistakeProgress,
} from '../../features/progress/progressService';
import { usePracticeSession } from '../../features/training/usePracticeSession';
import { useAutoAdvance } from '../../hooks/useAutoAdvance';
import type { PracticeSource } from '../../types/database';
import type { Question } from '../../types/question';
import { loadQuestionDatabase } from '../../utils/questions';

export function TrainingSessionPage() {
  const [params] = useSearchParams();
  const source: PracticeSource =
    params.get('source') === 'favorites' ? 'favorites' : 'mistakes';
  const questionId = params.get('questionId');
  const database = loadQuestionDatabase();
  const [ids, setIds] = useState<string[] | undefined>();
  useEffect(() => {
    const load =
      source === 'favorites'
        ? getFavoriteProgress()
        : getMistakeProgress(false);
    void load.then((progress) => {
      const allIds = progress.map((item) => item.questionId);
      setIds(questionId && allIds.includes(questionId) ? [questionId] : allIds);
    });
  }, [questionId, source]);
  const questions = useMemo(() => {
    if (!database.success || !ids) return [];
    const wanted = new Set(ids);
    return database.questions.filter((question) => wanted.has(question.id));
  }, [database, ids]);

  if (!database.success)
    return <div className="card text-red-700">{database.message}</div>;
  if (!ids)
    return (
      <div className="card animate-pulse text-center">Готовим тренировку…</div>
    );
  if (questions.length === 0) {
    return (
      <div className="card text-center">
        <h1 className="text-2xl font-black">Нет вопросов для тренировки</h1>
        <Link
          to={source === 'favorites' ? '/favorites' : '/mistakes'}
          className="btn-primary mt-5"
        >
          Вернуться к списку
        </Link>
      </div>
    );
  }
  return <PracticeContent questions={questions} source={source} />;
}

function PracticeContent({
  questions,
  source,
}: {
  questions: Question[];
  source: PracticeSource;
}) {
  const session = usePracticeSession(questions, source);
  useAutoAdvance(
    session.selectedAnswerId !== null,
    session.saving,
    () => void session.next(),
  );
  useEffect(() => {
    if (!session.loading) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [session.loading, session.position]);
  if (session.loading)
    return (
      <div className="card animate-pulse text-center">
        Восстанавливаем тренировку…
      </div>
    );
  if (session.finished) {
    return (
      <div className="card text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-3xl">
          ✓
        </div>
        <h1 className="mt-4 text-3xl font-black">Тренировка завершена</h1>
        <p className="mt-2 text-slate-600">
          Правильно: {session.correctCount} из {questions.length}
        </p>
        <Link
          to={source === 'favorites' ? '/favorites' : '/mistakes'}
          className="btn-primary mt-5"
        >
          К списку
        </Link>
      </div>
    );
  }
  if (!session.currentQuestion) return null;
  return (
    <section className={session.selectedAnswerId !== null ? 'pb-20' : ''}>
      <ProgressBar current={session.position} total={questions.length} />
      <QuestionCard
        question={session.currentQuestion}
        selectedAnswerId={session.selectedAnswerId}
        onAnswer={(answerId) => void session.answer(answerId)}
        isFavorite={session.isFavorite}
        onToggleFavorite={() => void session.toggleFavorite()}
      />
      {session.error && (
        <p className="mt-3 rounded-xl bg-red-50 p-3 font-semibold text-red-700">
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
                ? 'Завершить'
                : 'Следующий вопрос'
          }
        />
      )}
    </section>
  );
}
