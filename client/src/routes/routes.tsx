import type { RouteObject } from 'react-router';
import { Layout } from '../components/Layout';
import { NotFoundPage } from '../pages/NotFoundPage';
import {
  AdminQuestionsPage,
  DashboardPage,
  HistoryPage,
  LoginPage,
  ResultPage,
  SignupPage,
  TestPage,
} from '../pages/placeholders';
import { RouteErrorPage } from '../pages/RouteErrorPage';
import { GuestOnly, RequireAuth } from './guards';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/signup', element: <SignupPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: '/', element: <DashboardPage /> },
          { path: '/test', element: <TestPage /> },
          { path: '/results/:id', element: <ResultPage /> },
          { path: '/history', element: <HistoryPage /> },
        ],
      },
      {
        element: <RequireAuth role="admin" />,
        children: [{ path: '/admin/questions', element: <AdminQuestionsPage /> }],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
