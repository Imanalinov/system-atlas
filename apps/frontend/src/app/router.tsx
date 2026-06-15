// Отвечает за сборку маршрутов приложения из модульных роутов.

import { createBrowserRouter } from 'react-router-dom';
import { authRoutes } from '../modules/auth/routes';
import { RequireAuth } from '../modules/auth/RequireAuth';
import { AppLayout } from '../modules/core/AppLayout';
import { coreLayoutRoutes } from '../modules/core/routes';
import { HomePage } from '../modules/core/pages/HomePage';
import { HomeRedirectPage } from '../modules/core/pages/HomeRedirectPage';
import { diagramsAppRoutes, diagramsPublicRoutes } from '../directions/diagrams/routes';

export const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter([
  {
    // Корневой layout-less outlet + router-зависимые провайдеры.
    element: <HomePage />,
    children: [
      ...authRoutes,
      ...diagramsPublicRoutes,
      {
        index: true,
        element: (
          <RequireAuth>
            <HomeRedirectPage />
          </RequireAuth>
        ),
      },
      {
        // App layout-роут: sidebar + auth guard для всех вложенных страниц.
        element: (
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        ),
        children: [...coreLayoutRoutes, ...diagramsAppRoutes],
      },
    ],
  },
]);
