import { useMemo } from 'react';
import { useSettingsStore } from '../../store/settingsStore';
import type { Question } from '../../types/question';
import { shuffleWithSeed } from '../../utils/shuffle';
import { QuestionImage } from '../QuestionImage/QuestionImage';

type QuestionCardProps = {
  question: Question;
  selectedAnswerId: number | null;
  onAnswer: (answerId: number) => void;
  revealResult?: boolean;
  lockAfterAnswer?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
};

export function QuestionCard({
  question,
  selectedAnswerId,
  onAnswer,
  revealResult = true,
  lockAfterAnswer = true,
  isFavorite = false,
  onToggleFavorite,
}: QuestionCardProps) {
  const answered = selectedAnswerId !== null;
  const shuffleAnswers = useSettingsStore(
    (state) => state.settings.shuffleAnswers,
  );
  const displayedAnswers = useMemo(
    () =>
      shuffleAnswers
        ? shuffleWithSeed(question.answers, question.id)
        : question.answers,
    [question.answers, question.id, shuffleAnswers],
  );
  const selectedAnswer = question.answers.find(
    (answer) => answer.id === selectedAnswerId,
  );
  return (
    <article className="card mt-5">
      <QuestionImage
        key={question.id}
        image={question.image}
        alt={question.text}
      />
      <div className="mb-2 flex items-start justify-between gap-3">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">
          {question.topics.join(' · ')}
        </p>
        {onToggleFavorite && (
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={
              isFavorite ? 'Удалить из избранного' : 'Добавить в избранное'
            }
            aria-pressed={isFavorite}
            className={`tap-target -mt-2 shrink-0 rounded-xl text-2xl ${isFavorite ? 'text-amber-500' : 'text-slate-300'}`}
          >
            {isFavorite ? '★' : '☆'}
          </button>
        )}
      </div>
      <h1 className="text-xl font-extrabold leading-snug sm:text-2xl">
        {question.text}
      </h1>
      <div className="mt-6 space-y-3">
        {displayedAnswers.map((answer, index) => {
          const selected = selectedAnswerId === answer.id;
          const state =
            revealResult && answered && answer.isCorrect
              ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
              : revealResult && answered && selected
                ? 'border-red-500 bg-red-50 text-red-900'
                : selected
                  ? 'border-primary bg-blue-50 text-blue-900'
                  : 'border-slate-200 bg-white hover:border-blue-300';
          return (
            <button
              key={answer.id}
              type="button"
              disabled={lockAfterAnswer && answered}
              onClick={() => onAnswer(answer.id)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 p-4 text-left font-semibold transition ${state} disabled:cursor-default`}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 text-sm">
                {index + 1}
              </span>
              {answer.text}
            </button>
          );
        })}
      </div>
      {revealResult && answered && selectedAnswer?.isCorrect && (
        <div className="mt-5 rounded-2xl bg-blue-50 p-4">
          <p className="font-extrabold">Пояснение</p>
          <p className="mt-1 leading-relaxed text-slate-700">
            {selectedAnswer.explanation ?? question.explanation}
          </p>
        </div>
      )}
      {revealResult &&
        answered &&
        selectedAnswer &&
        !selectedAnswer.isCorrect && (
          <details className="mt-5 rounded-2xl bg-blue-50 p-4">
            <summary className="cursor-pointer font-extrabold">
              Почему мой ответ неверный?
            </summary>
            <p className="mt-2 leading-relaxed text-slate-700">
              {selectedAnswer.explanation ?? question.explanation}
            </p>
          </details>
        )}
    </article>
  );
}
