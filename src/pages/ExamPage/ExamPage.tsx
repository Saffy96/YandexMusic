import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { ExamTimer } from '../../components/ExamTimer/ExamTimer';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { QuestionCard } from '../../components/QuestionCard/QuestionCard';
import { getRecentExamAttempts } from '../../features/exam/examService';
import { useQuestionDatabase } from '../../features/questions/useQuestionDatabase';
import { useExam } from '../../hooks/useExam';
import { useFavorite } from '../../hooks/useFavorite';
import type { ExamAttempt } from '../../types/database';
import type { Question } from '../../types/question';

export function ExamPage() {
  const database = useQuestionDatabase();
  return <ExamContent questions={database.questions} />;
}

function ExamContent({ questions }: { questions: Question[] }) {
  const exam = useExam(questions);
  const favorite = useFavorite(exam.currentQuestion?.id);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [history, setHistory] = useState<ExamAttempt[]>([]);
  useEffect(() => {
    if (!exam.session) void getRecentExamAttempts().then(setHistory);
  }, [exam.session]);

  if (exam.loading)
    return (
      <div className="card animate-pulse text-center text-slate-500">
        Проверяем сохранённый экзамен…
      </div>
    );
  if (!exam.session) {
    return (
      <section>
        <div className="card">
          <p className="text-sm font-bold uppercase tracking-widest text-orange-600">
            Симуляция экзамена
          </p>
          <h1 className="mt-2 text-3xl font-black">20 вопросов · 20 минут</h1>
          <ul className="mt-5 space-y-3 text-slate-600">
            <li>
              • Основная часть: четыре тематических блока по пять вопросов.
            </li>
            <li>• До завершения правильные ответы и пояснения скрыты.</li>
            <li>
              • За ошибку назначается пять дополнительных вопросов по той же
              теме.
            </li>
            <li>
              • Две ошибки в одном блоке, три ошибки или ошибка в дополнительной
              части означают несдачу.
            </li>
          </ul>
          {exam.error && (
            <p className="mt-4 rounded-xl bg-red-50 p-3 text-red-700">
              {exam.error}
            </p>
          )}
          <button
            type="button"
            onClick={() => void exam.start()}
            className="btn-primary mt-6 w-full"
          >
            Начать экзамен
          </button>
        </div>
        {history.length > 0 && (
          <div className="mt-7">
            <h2 className="text-xl font-black">Последние попытки</h2>
            <div className="mt-3 space-y-3">
              {history.map((attempt) => (
                <Link
                  key={attempt.id}
                  to={`/exam/result/${attempt.id}`}
                  className="card flex items-center justify-between py-4"
                >
                  <div>
                    <strong>{attempt.passed ? 'Сдан' : 'Не сдан'}</strong>
                    <p className="text-sm text-slate-500">
                      {new Date(attempt.finishedAt).toLocaleString('ru-RU')}
                    </p>
                  </div>
                  <span
                    className={
                      attempt.passed
                        ? 'font-black text-emerald-600'
                        : 'font-black text-red-600'
                    }
                  >
                    {
                      attempt.mainAnswers.filter((answer) => answer.isCorrect)
                        .length
                    }
                    /{attempt.mainAnswers.length}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  const current = exam.currentQuestion;
  if (!current)
    return (
      <div className="card text-red-700">
        Не удалось загрузить вопрос экзамена
      </div>
    );
  const answeredCount = Object.keys(exam.currentAnswers).length;
  const totalQuestions = exam.examQuestions.length;
  const additional = exam.session.stage === 'additional';
  const mainWrongAnswers = exam.session.mainQuestionIds.reduce((total, id) => {
    const answerId = exam.session?.mainAnswers[id];
    if (answerId === undefined) return total;
    const question = questions.find((item) => item.id === id);
    return total + Number(question?.correctAnswerId !== answerId);
  }, 0);
  return (
    <section>
      <div className="sticky top-0 z-10 -mx-4 mb-4 border-b border-slate-200 bg-canvas/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-[720px] items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">
              {additional ? 'Дополнительный блок' : 'Основная часть'}
            </p>
            <p className="font-black">
              {answeredCount} из {totalQuestions} отвечено
            </p>
          </div>
          <ExamTimer seconds={exam.remainingSeconds} />
        </div>
      </div>
      {additional && (
        <div className="mb-4 rounded-2xl border border-orange-200 bg-orange-50 p-4 font-bold text-orange-900">
          {exam.session.additionalSelectionMode === 'block-fallback'
            ? `Назначено ${totalQuestions} дополнительных вопросов по тематическому блоку.`
            : totalQuestions === 5
              ? 'Допущена ошибка. Вам назначено 5 дополнительных вопросов'
              : 'Вам назначено 10 дополнительных вопросов по двум темам'}
        </div>
      )}
      <ProgressBar current={answeredCount} total={totalQuestions} />
      <div className="mt-4 grid grid-cols-10 gap-1.5">
        {exam.examQuestions.map((question, index) => (
          <button
            key={question.id}
            type="button"
            onClick={() => void exam.goTo(index)}
            aria-label={`Вопрос ${index + 1}`}
            className={`min-h-10 rounded-lg text-sm font-black ${index === exam.session?.currentPosition ? 'bg-primary text-white' : exam.currentAnswers[question.id] !== undefined ? 'bg-blue-100 text-primary' : 'bg-white text-slate-500'}`}
          >
            {index + 1}
          </button>
        ))}
      </div>
      <QuestionCard
        question={current}
        selectedAnswerId={exam.selectedAnswerId}
        onAnswer={exam.answer}
        revealResult={false}
        lockAfterAnswer={exam.currentAnswerConfirmed}
        isFavorite={favorite.isFavorite}
        onToggleFavorite={() => void favorite.toggleFavorite()}
      />
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={exam.session.currentPosition === 0}
          onClick={() => void exam.goTo(exam.session!.currentPosition - 1)}
          className="min-h-12 rounded-2xl border-2 border-slate-200 font-bold disabled:opacity-40"
        >
          Назад
        </button>
        <button
          type="button"
          disabled={
            exam.session.currentPosition === totalQuestions - 1 &&
            (exam.currentAnswerConfirmed || !exam.hasPendingAnswer)
          }
          onClick={() => void exam.next()}
          className="btn-primary disabled:opacity-40"
        >
          {exam.session.currentPosition === totalQuestions - 1
            ? 'Принять ответ'
            : 'Далее'}
        </button>
      </div>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="mt-4 min-h-12 w-full rounded-2xl text-sm font-bold text-red-600"
      >
        Завершить досрочно
      </button>
      {exam.error && (
        <p className="mt-3 rounded-xl bg-red-50 p-3 text-red-700">
          {exam.error}
        </p>
      )}
      <ConfirmDialog
        open={confirmOpen}
        title="Завершить экзамен?"
        message={`Без ответа останется ${totalQuestions - answeredCount} вопросов. Они будут засчитаны как ошибки.${!additional && mainWrongAnswers < 2 ? ' При одной или двух ошибках могут быть назначены дополнительные вопросы.' : ''}`}
        confirmLabel="Завершить"
        cancelLabel="Продолжить экзамен"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void exam.finish()}
      />
    </section>
  );
}
