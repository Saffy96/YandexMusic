import { formatExamDuration } from '../../utils/exam';

export function ResultCard({
  correct,
  wrong,
  durationSeconds,
  passed,
}: {
  correct: number;
  wrong: number;
  durationSeconds: number;
  passed: boolean;
}) {
  return (
    <section
      className={`card text-center ${passed ? 'border-emerald-200' : 'border-red-200'}`}
    >
      <div
        className={`mx-auto grid size-16 place-items-center rounded-full text-3xl ${passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}
      >
        {passed ? '✓' : '×'}
      </div>
      <h1 className="mt-4 text-3xl font-black">
        {passed ? 'Экзамен сдан' : 'Экзамен не сдан'}
      </h1>
      <div className="mt-6 grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-emerald-50 p-3">
          <strong className="block text-2xl text-emerald-700">{correct}</strong>
          <span className="text-sm text-slate-500">Верно</span>
        </div>
        <div className="rounded-2xl bg-red-50 p-3">
          <strong className="block text-2xl text-red-700">{wrong}</strong>
          <span className="text-sm text-slate-500">Ошибок</span>
        </div>
        <div className="rounded-2xl bg-blue-50 p-3">
          <strong className="block text-xl text-primary">
            {formatExamDuration(durationSeconds)}
          </strong>
          <span className="text-sm text-slate-500">Время</span>
        </div>
      </div>
    </section>
  );
}
