import { useRef, useState, type ChangeEvent } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import {
  createProgressExport,
  importProgress,
  parseProgressExport,
  resetAllProgress,
} from '../../features/settings/progressTransfer';
import { useSettingsStore } from '../../store/settingsStore';
import { useQuestionDatabase } from '../../features/questions/useQuestionDatabase';
import type { ThemePreference } from '../../types/settings';

const themes: Array<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'Как в системе' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
];

export function SettingsPage() {
  const { meta } = useQuestionDatabase();
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const hydrate = useSettingsStore((state) => state.hydrate);
  const fileInput = useRef<HTMLInputElement>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const exportData = async () => {
    setBusy(true);
    try {
      const data = await createProgressExport();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pdd-progress-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage('Резервная копия сохранена.');
    } finally {
      setBusy(false);
    }
  };

  const importData = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const data = parseProgressExport(await file.text());
      await importProgress(data);
      await hydrate();
      setMessage('Прогресс успешно восстановлен.');
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Не удалось импортировать файл.',
      );
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    try {
      await resetAllProgress();
      setResetOpen(false);
      setMessage('Прогресс удалён. Настройки сохранены.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-3xl font-black">Настройки</h1>
        <p className="mt-1 text-slate-600">Настройте тренажёр под себя.</p>
      </div>

      <div className="card">
        <h2 className="text-xl font-black">Оформление</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {themes.map((theme) => (
            <label
              key={theme.value}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border-2 border-slate-200 px-4 font-bold"
            >
              <input
                type="radio"
                name="theme"
                value={theme.value}
                checked={settings.theme === theme.value}
                onChange={() => void update({ theme: theme.value })}
              />
              {theme.label}
            </label>
          ))}
        </div>
      </div>

      <div className="card space-y-5">
        <h2 className="text-xl font-black">Тренировка</h2>
        <SettingToggle
          label="Перемешивать варианты ответа"
          description="Порядок стабилен внутри одного вопроса."
          checked={settings.shuffleAnswers}
          onChange={(checked) => void update({ shuffleAnswers: checked })}
        />
        <SettingToggle
          label="Автоматически переходить дальше"
          description="После показа правильного ответа в билетах и тренировках."
          checked={settings.autoAdvance}
          onChange={(checked) => void update({ autoAdvance: checked })}
        />
        <label className={`block ${settings.autoAdvance ? '' : 'opacity-50'}`}>
          <span className="font-bold">
            Задержка: {(settings.autoAdvanceDelayMs / 1000).toFixed(1)} сек.
          </span>
          <input
            className="mt-3 w-full accent-blue-600"
            type="range"
            min="500"
            max="5000"
            step="500"
            disabled={!settings.autoAdvance}
            value={settings.autoAdvanceDelayMs}
            onChange={(event) =>
              void update({ autoAdvanceDelayMs: Number(event.target.value) })
            }
          />
        </label>
      </div>

      <div className="card">
        <h2 className="text-xl font-black">Данные</h2>
        <p className="mt-2 text-sm font-semibold text-slate-500">
          База вопросов: {meta.version}
          {meta.checkedAt ? ` · проверена ${meta.checkedAt}` : ''}
        </p>
        <p className="mt-2 text-slate-600">
          Экспорт включает прогресс, экзамены, избранное и незавершённые сессии.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={() => void exportData()}
          >
            Экспортировать JSON
          </button>
          <button
            type="button"
            className="min-h-12 rounded-2xl border-2 border-primary px-5 font-bold text-primary"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
            Импортировать JSON
          </button>
          <input
            ref={fileInput}
            className="sr-only"
            type="file"
            accept="application/json,.json"
            onChange={(event) => void importData(event)}
          />
        </div>
        <button
          type="button"
          className="mt-5 min-h-12 w-full rounded-2xl bg-red-600 px-5 font-bold text-white"
          disabled={busy}
          onClick={() => setResetOpen(true)}
        >
          Сбросить весь прогресс
        </button>
        {message && (
          <p
            role="status"
            className="mt-4 rounded-2xl bg-blue-50 p-3 font-semibold text-blue-900"
          >
            {message}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Сбросить весь прогресс?"
        message="Будут удалены ответы, избранное, история экзаменов и незавершённые сессии. Выбранные настройки сохранятся."
        confirmLabel={busy ? 'Удаляем…' : 'Сбросить прогресс'}
        onCancel={() => setResetOpen(false)}
        onConfirm={() => void reset()}
      />
    </section>
  );
}

function SettingToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block font-bold">{label}</span>
        <span className="mt-1 block text-sm text-slate-600">{description}</span>
      </span>
      <input
        className="size-5 shrink-0 accent-blue-600"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
