import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QuestionImage } from '../../components/QuestionImage/QuestionImage';
import { ResultCard } from '../../components/ResultCard/ResultCard';
import { getExamAttempt } from '../../features/exam/examService';
import type { ExamAttempt } from '../../types/database';
import { loadQuestionDatabase } from '../../utils/questions';

export function ExamResultPage() {
  const { id } = useParams();
  const attemptId = Number(id);
  const [attempt, setAttempt] = useState<ExamAttempt | null | undefined>(
    undefined,
  );
  const database = loadQuestionDatabase();
  useEffect(() => {
    if (!Number.isInteger(attemptId)) {
      setAttempt(null);
      return;
    }
    void getExamAttempt(attemptId).then((result) => setAttempt(result ?? null));
  }, [attemptId]);
  const questionsById = useMemo(
    () =>
      new Map(
        database.success
          ? database.questions.map((question) => [question.id, question])
          : [],
      ),
    [database],
  );
  if (attempt === undefined)
    return (
      <div className="card animate-pulse text-center">Загружаем результат…</div>
    );
  if (!attempt || !database.success) {
    return (
      <div className="card">
        <h1 className="text-2xl font-black">Результат не найден</h1>
        <Link to="/exam" className="btn-primary mt-5">
          К экзамену
        </Link>
      </div>
    );
  }
  const mistakes = attempt.answers.filter((answer) => !answer.isCorrect);
  return (
    <section>
      <ResultCard
        correct={attempt.correctAnswers}
        wrong={attempt.wrongAnswers}
        durationSeconds={attempt.durationSeconds}
        passed={attempt.passed}
      />
      {mistakes.length > 0 && (
        <div className="mt-7">
          <h2 className="text-2xl font-black">Ошибки</h2>
          <div className="mt-4 space-y-4">
            {mistakes.map((answer, index) => {
              const question = questionsById.get(answer.questionId);
              if (!question) return null;
              const selected = question.answers.find(
                (item) => item.id === answer.selectedAnswerId,
              );
              const correct = question.answers.find(
                (item) => item.id === answer.correctAnswerId,
              );
              return (
                <article key={answer.questionId} className="card">
                  <p className="text-sm font-bold text-orange-600">
                    Ошибка {index + 1} · Билет {question.ticketNumber}
                  </p>
                  <QuestionImage image={question.image} alt={question.text} />
                  <h3 className="mt-2 text-lg font-black">{question.text}</h3>
                  <p className="mt-4 rounded-xl bg-red-50 p-3 text-red-800">
                    <strong>Ваш ответ:</strong> {selected?.text ?? 'Нет ответа'}
                  </p>
                  <p className="mt-2 rounded-xl bg-emerald-50 p-3 text-emerald-800">
                    <strong>Правильный ответ:</strong> {correct?.text}
                  </p>
                  <p className="mt-3 leading-relaxed text-slate-600">
                    {question.explanation}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {mistakes.length > 0 && (
          <Link
            to="/mistakes"
            className="min-h-12 rounded-2xl border-2 border-primary px-5 py-3 text-center font-bold text-primary"
          >
            Повторить ошибки
          </Link>
        )}
        <Link to="/exam" className="btn-primary">
          Новый экзамен
        </Link>
      </div>
    </section>
  );
}
