import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function PwaStatus() {
  const [online, setOnline] = useState(window.navigator.onLine);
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
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!online) {
    return (
      <div className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl bg-slate-900 p-3 text-center text-sm font-bold text-white shadow-xl">
        Нет сети — приложение работает офлайн
      </div>
    );
  }
  if (needRefresh) {
    return (
      <div className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-200">
        <p className="font-black">Доступна новая версия</p>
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
            onClick={() => void updateServiceWorker(true)}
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
        Приложение готово к работе офлайн · Закрыть
      </button>
    );
  }
  return null;
}
