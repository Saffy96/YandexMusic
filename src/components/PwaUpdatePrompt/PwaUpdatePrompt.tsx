import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { loadExamSession } from '../../features/exam/examService';
import { useExamStore } from '../../store/examStore';

export function PwaUpdatePrompt() {
  const session = useExamStore((state) => state.session);
  const [deferredForExam, setDeferredForExam] = useState(false);
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error('Не удалось зарегистрировать service worker', error);
    },
  });

  useEffect(() => {
    if (!deferredForExam || session) return;
    void loadExamSession().then((stored) => {
      if (!stored) void updateServiceWorker(true);
    });
  }, [deferredForExam, session, updateServiceWorker]);

  const update = async () => {
    if (session ?? (await loadExamSession())) {
      setDeferredForExam(true);
      return;
    }
    await updateServiceWorker(true);
  };

  if (needRefresh) {
    return (
      <div className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-200">
        <p className="font-black">Доступна новая версия</p>
        {deferredForExam && (
          <p className="mt-2 text-sm text-orange-800">
            Обновление будет установлено после завершения экзамена, чтобы не
            потерять ответы.
          </p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            className="min-h-11 rounded-xl border border-slate-200 font-bold"
          >
            Позже
          </button>
          <button
            type="button"
            onClick={() => void update()}
            className="min-h-11 rounded-xl bg-primary font-bold text-white"
          >
            Обновить
          </button>
        </div>
      </div>
    );
  }
  if (offlineReady) {
    return (
      <button
        type="button"
        onClick={() => setOfflineReady(false)}
        className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl bg-emerald-600 p-3 text-center text-sm font-bold text-white shadow-xl"
      >
        Приложение готово к работе без интернета · Закрыть
      </button>
    );
  }
  return null;
}
