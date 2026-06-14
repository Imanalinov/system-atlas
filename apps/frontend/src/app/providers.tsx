// Отвечает за подключение глобальных providers приложения.

import { ReactFlowProvider } from '@xyflow/react';
import type { ReactNode } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../modules/auth/AuthProvider';
import { ThemeProvider } from '../shared/ui/theme-provider';

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <ReactFlowProvider>{children}</ReactFlowProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
