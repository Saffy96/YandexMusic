import { usePwaInstall } from '../../hooks/usePwaInstall';

export function PwaInstallButton() {
  const install = usePwaInstall();
  if (!install.canInstall) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => void install.install()}
        className="min-h-11 rounded-xl bg-blue-50 px-3 text-sm font-bold text-primary"
      >
        Установить
      </button>
      {install.instructionsOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-4"
          onMouseDown={install.closeInstructions}
        >
          <div
            className="card max-w-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="ios-install-title" className="text-2xl font-black">
              Установка на iPhone
            </h2>
            <ol className="mt-4 space-y-3 text-slate-600">
              <li>1. Нажмите кнопку «Поделиться» в Safari.</li>
              <li>2. Выберите «На экран Домой».</li>
              <li>3. Подтвердите кнопкой «Добавить».</li>
            </ol>
            <button
              type="button"
              onClick={install.closeInstructions}
              className="btn-primary mt-6 w-full"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
}
