// Объявляет защищённые routes минимального направления system-map.

import { Outlet, type RouteObject } from 'react-router-dom';
import { RequireAuth } from '@/modules/auth/RequireAuth';

export const systemMapRoutes: RouteObject = {
  path: 'system-map',
  element: (
    <RequireAuth>
      <Outlet />
    </RequireAuth>
  ),
  children: [
    {
      path: 'projects/:projectId',
      lazy: async () => ({
        Component: (await import('./pages/SystemMapProjectPage'))
          .SystemMapProjectPage,
      }),
    },
  ],
};
