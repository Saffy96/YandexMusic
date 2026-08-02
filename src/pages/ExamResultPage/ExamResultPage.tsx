import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QuestionImage } from '../../components/QuestionImage/QuestionImage';
import { ResultCard } from '../../components/ResultCard/ResultCard';
import { getExamAttempt } from '../../features/exam/examService';
import type { ExamAnswer, ExamAttempt } from '../../types/database';
import type { Question } from '../../types/question';
import { loadQuestionDatabase } from '../../utils/questions';

const failureLabels: Record<string, string> = {
  'three-errors': 'Три и более ошибок в основной части',
  'two-errors-in-one-block': 'Две ошибки в одном тематическом блоке',
  'time-expired': 'Истекло отведённое время',
  'additional-error': 'Ошибка в дополнительной части',
  'legacy-incomplete':
    'Попытка была завершена до введения обязательных дополнительных вопросов',
};

export function ExamResultPage() {
  const { id } = useParams();
  const attemptId = Number(id);
  const [attempt, setAttempt] = useState<ExamAttempt | null>();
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

  const mainMistakes = attempt.mainAnswers.filter(
    (answer) => !answer.isCorrect,
  );
  const additionalMistakes = attempt.additionalAnswers.filter(
    (answer) => !answer.isCorrect,
  );
  const correct =
    attempt.mainAnswers.length -
    mainMistakes.length +
    attempt.additionalAnswers.length -
    additionalMistakes.length;
  const wrong = mainMistakes.length + additionalMistakes.length;

  return (
    <section>
      <ResultCard
        correct={correct}
        wrong={wrong}
        durationSeconds={attempt.durationSeconds}
        passed={attempt.passed}
      />
      {!attempt.passed && attempt.failureReason && (
        <p className="mt-4 rounded-2xl bg-red-50 p-4 font-bold text-red-800">
          Причина:{' '}
          {failureLabels[attempt.failureReason] ?? attempt.failureReason}
        </p>
      )}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <PartSummary
          title="Основная часть"
          total={attempt.mainAnswers.length}
          wrong={attempt.mainWrongAnswers}
        />
        {attempt.additionalAnswers.length > 0 && (
          <PartSummary
            title="Дополнительная часть"
            total={attempt.additionalAnswers.length}
            wrong={attempt.additionalWrongAnswers}
          />
        )}
      </div>
      <MistakeSection
        title="Ошибки основной части"
        mistakes={mainMistakes}
        questionsById={questionsById}
      />
      <MistakeSection
        title="Ошибки дополнительной части"
        mistakes={additionalMistakes}
        questionsById={questionsById}
      />
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {wrong > 0 && (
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

function PartSummary({
  title,
  total,
  wrong,
}: {
  title: string;
  total: number;
  wrong: number;
}) {
  return (
    <div className="card py-4">
      <h2 className="font-black">{title}</h2>
      <p className="mt-1 text-slate-600">
        Верно: {total - wrong} из {total} · ошибок: {wrong}
      </p>
    </div>
  );
}

function MistakeSection({
  title,
  mistakes,
  questionsById,
}: {
  title: string;
  mistakes: ExamAnswer[];
  questionsById: Map<string, Question>;
}) {
  if (mistakes.length === 0) return null;
  return (
    <div className="mt-7">
      <h2 className="text-2xl font-black">{title}</h2>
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
                Ошибка {index + 1} · Блок {answer.blockNumber} · Билет{' '}
                {question.ticketNumber}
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
  );
}
