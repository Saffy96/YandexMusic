type ProgressBarProps = {
  current: number;
  total: number;
  completed?: number;
};

export function ProgressBar({
  current,
  total,
  completed = current,
}: ProgressBarProps) {
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  return (
    <div>
      <div className="mb-2 flex justify-between text-sm font-semibold text-slate-500">
        <span>
          Вопрос {Math.min(current + 1, total)} из {total}
        </span>
        <span>{percentage}%</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={completed}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
