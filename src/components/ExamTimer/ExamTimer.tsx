import { formatExamDuration } from '../../utils/exam';

export function ExamTimer({ seconds }: { seconds: number }) {
  const urgent = seconds <= 5 * 60;
  return (
    <div
      className={`rounded-xl px-3 py-2 font-mono text-lg font-black ${urgent ? 'bg-red-100 text-red-700' : 'bg-blue-50 text-primary'}`}
      role="timer"
      aria-label={`Осталось ${formatExamDuration(seconds)}`}
    >
      {formatExamDuration(seconds)}
    </div>
  );
}
