import type { RouteObject } from 'react-router';
import { Layout } from '../components/Layout';
import { Spinner } from '../components/Spinner';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RouteErrorPage } from '../pages/RouteErrorPage';
import { GuestOnly, RequireAuth } from './guards';

/*
 * Each page is code-split: its JavaScript is downloaded only when the page is
 * first opened. That keeps the initial download small on mobile networks, and
 * students never download the admin page's code.
 *
 * This is a factory, not a constant: React Router mutates route objects when
 * it resolves lazy routes, so every router must get its own fresh copy.
 */
export const createRoutes = (): RouteObject[] => [
  {
    element: <Layout />,
    errorElement: <RouteErrorPage />,
    // Shown for the moment the first page's code is downloading.
    hydrateFallbackElement: <Spinner />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          {
            path: '/login',
            lazy: { Component: async () => (await import('../features/auth/LoginPage')).LoginPage },
          },
          {
            path: '/signup',
            lazy: {
              Component: async () => (await import('../features/auth/SignupPage')).SignupPage,
            },
          },
        ],
      },
      {
        // Taking tests is for students only; the server enforces the same rule.
        element: <RequireAuth role="student" />,
        children: [
          {
            path: '/',
            lazy: {
              Component: async () =>
                (await import('../features/dashboard/DashboardPage')).DashboardPage,
            },
          },
          {
            path: '/test',
            lazy: { Component: async () => (await import('../features/test/TestPage')).TestPage },
          },
          {
            path: '/results/:id',
            lazy: {
              Component: async () => (await import('../features/results/ResultPage')).ResultPage,
            },
          },
          {
            path: '/history',
            lazy: {
              Component: async () => (await import('../features/results/HistoryPage')).HistoryPage,
            },
          },
        ],
      },
      {
        element: <RequireAuth role="admin" />,
        children: [
          {
            path: '/admin/questions',
            lazy: {
              Component: async () =>
                (await import('../features/admin/AdminQuestionsPage')).AdminQuestionsPage,
            },
          },
          {
            path: '/admin/questions/new',
            lazy: {
              Component: async () =>
                (await import('../features/admin/QuestionFormPage')).QuestionFormPage,
            },
          },
          {
            path: '/admin/questions/:id/edit',
            lazy: {
              Component: async () =>
                (await import('../features/admin/QuestionFormPage')).QuestionFormPage,
            },
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
