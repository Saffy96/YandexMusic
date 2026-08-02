type QuestionNextButtonProps = {
  disabled: boolean;
  label: string;
  onClick: () => void;
};

export function QuestionNextButton({
  disabled,
  label,
  onClick,
}: QuestionNextButtonProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 px-4">
      <div className="mx-auto max-w-[720px] rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-card backdrop-blur">
        <button
          type="button"
          disabled={disabled}
          onClick={onClick}
          className="btn-primary pointer-events-auto w-full disabled:opacity-60"
        >
          {label}
        </button>
      </div>
    </div>
  );
}
