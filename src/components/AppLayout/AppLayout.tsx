import { NavLink, Outlet } from 'react-router-dom';
import { PwaInstallButton } from '../PwaInstallButton/PwaInstallButton';
import { PwaStatus } from '../PwaStatus/PwaStatus';
import { PwaUpdatePrompt } from '../PwaUpdatePrompt/PwaUpdatePrompt';

const links = [
  { to: '/', label: 'Главная', icon: '⌂' },
  { to: '/tickets', label: 'Билеты', icon: '▦' },
  { to: '/training', label: 'Обучение', icon: '▶' },
  { to: '/statistics', label: 'Статистика', icon: '▥' },
];

export function AppLayout() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[720px] items-center justify-between px-4">
          <NavLink to="/" className="text-lg font-extrabold tracking-tight">
            <span className="mr-2 rounded-xl bg-primary px-2.5 py-1.5 text-white">
              ПДД
            </span>
            Тренажёр
          </NavLink>
          <div className="flex items-center gap-1">
            <PwaInstallButton />
            <NavLink
              to="/settings"
              className="tap-target rounded-xl text-xl"
              aria-label="Настройки"
            >
              ⚙
            </NavLink>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-4 pb-28 pt-6">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto grid max-w-[720px] grid-cols-4 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center rounded-xl text-xs font-semibold ${isActive ? 'bg-blue-50 text-primary' : 'text-slate-500'}`
              }
            >
              <span className="text-xl" aria-hidden="true">
                {link.icon}
              </span>
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <PwaStatus />
      <PwaUpdatePrompt />
    </div>
  );
}
