import { useEffect, useState } from 'react';

export function PwaStatus() {
  const [online, setOnline] = useState(window.navigator.onLine);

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
  return null;
}
