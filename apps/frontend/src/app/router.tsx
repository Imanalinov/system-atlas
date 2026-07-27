// Отвечает за сборку маршрутов приложения из модульных префикс-роутов.

import { createBrowserRouter } from 'react-router-dom';
import { RouterProviders } from './RouterProviders';
import { RouteHydrateFallback } from './RouteHydrateFallback';
import { authRoutes } from '@/modules/auth/routes';
import { RequireAuth } from '@/modules/auth/RequireAuth';
import { createMainRoutes } from '@/modules/core/routes';
import { HomeRedirectPage } from '@/modules/core/pages/HomeRedirectPage';
import {
  diagramsRoutes,
  diagramsWorkspaceSettingsRoutes,
  publicDiagramRoute,
} from '@/directions/diagrams/routes';
import { systemMapRoutes } from '@/directions/system-map/routes';

const mainRoutes = createMainRoutes({
  workspaceSettingsRoutes: diagramsWorkspaceSettingsRoutes,
});

export const router: ReturnType<typeof createBrowserRouter> =
  createBrowserRouter([
    // Public embed не монтирует AuthProvider: просмотр схемы не должен читать или
    // ротировать приватную refresh-session пользователя.
    {
      ...publicDiagramRoute,
      HydrateFallback: RouteHydrateFallback,
    },
    {
      // Остальные маршруты участвуют в auth runtime и восстановлении cookie-сессии.
      element: <RouterProviders />,
      HydrateFallback: RouteHydrateFallback,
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
        systemMapRoutes,
      ],
    },
  ]);
