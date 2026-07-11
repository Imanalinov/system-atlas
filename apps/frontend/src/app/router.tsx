// Отвечает за сборку маршрутов приложения из модульных префикс-роутов.

import { createBrowserRouter } from 'react-router-dom';
import { RouterProviders } from './RouterProviders';
import { authRoutes } from '@/modules/auth/routes';
import { RequireAuth } from '@/modules/auth/RequireAuth';
import { mainRoutes } from '@/modules/core/routes';
import { HomeRedirectPage } from '@/modules/core/pages/HomeRedirectPage';
import { diagramsRoutes, publicDiagramRoute } from '@/directions/diagrams/routes';

export const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter([
  {
    // Корень: только router-зависимые провайдеры + точка монтирования модулей.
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
      publicDiagramRoute,
    ],
  },
]);
