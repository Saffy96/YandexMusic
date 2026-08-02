import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout/AppLayout';
import { ExamPage } from '../pages/ExamPage/ExamPage';
import { ExamResultPage } from '../pages/ExamResultPage/ExamResultPage';
import { HomePage } from '../pages/HomePage/HomePage';
import { FavoritesPage } from '../pages/FavoritesPage/FavoritesPage';
import { MistakesPage } from '../pages/MistakesPage/MistakesPage';
import { PlaceholderPage } from '../pages/PlaceholderPage/PlaceholderPage';
import { StatisticsPage } from '../pages/StatisticsPage/StatisticsPage';
import { SettingsPage } from '../pages/SettingsPage/SettingsPage';
import { TicketPage } from '../pages/TicketPage/TicketPage';
import { TicketsPage } from '../pages/TicketsPage/TicketsPage';
import { TrainingPage } from '../pages/TrainingPage/TrainingPage';
import { TrainingSessionPage } from '../pages/TrainingSessionPage/TrainingSessionPage';

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/tickets', element: <TicketsPage /> },
      { path: '/tickets/:ticketId', element: <TicketPage /> },
      { path: '/training', element: <TrainingPage /> },
      {
        path: '/training/session',
        element: <TrainingSessionPage />,
      },
      { path: '/exam', element: <ExamPage /> },
      {
        path: '/exam/result/:id',
        element: <ExamResultPage />,
      },
      {
        path: '/mistakes',
        element: <MistakesPage />,
      },
      { path: '/favorites', element: <FavoritesPage /> },
      { path: '/statistics', element: <StatisticsPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <PlaceholderPage title="Страница не найдена" /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
