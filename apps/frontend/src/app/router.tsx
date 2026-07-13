// Отвечает за сборку маршрутов приложения из модульных префикс-роутов.

import { createBrowserRouter } from 'react-router-dom';
import { RouterProviders } from './RouterProviders';
import { authRoutes } from '@/modules/auth/routes';
import { RequireAuth } from '@/modules/auth/RequireAuth';
import { mainRoutes } from '@/modules/core/routes';
import { HomeRedirectPage } from '@/modules/core/pages/HomeRedirectPage';
import { diagramsRoutes, publicDiagramRoute } from '@/directions/diagrams/routes';

export const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter([
  // Public embed не монтирует AuthProvider: просмотр схемы не должен читать или
  // ротировать приватную refresh-session пользователя.
  publicDiagramRoute,
  {
    // Остальные маршруты участвуют в auth runtime и восстановлении cookie-сессии.
    element: <RouterProviders />,
    children: [
      {
        index: true,
        element: (
          <RequireAuth>
            <HomeRedirectPage />
          </RequireAuth>
        ),
      },
      authRoutes,
      mainRoutes,
      diagramsRoutes,
    ],
  },
]);
