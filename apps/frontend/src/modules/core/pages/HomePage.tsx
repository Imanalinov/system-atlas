// Отвечает за корневую страницу core: router outlet без layout + router-зависимые провайдеры.

import { ReactFlowProvider } from '@xyflow/react';
import { Outlet } from 'react-router-dom';
import { AuthProvider } from '@/modules/auth/AuthProvider';

export function HomePage() {
  return (
    <AuthProvider>
      <ReactFlowProvider>
        <Outlet />
      </ReactFlowProvider>
    </AuthProvider>
  );
}
