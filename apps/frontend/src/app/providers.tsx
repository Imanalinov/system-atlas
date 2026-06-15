// Отвечает за подключение router-независимых глобальных providers приложения.

import type { ReactNode } from 'react';
import { ThemeProvider } from '../shared/ui/theme-provider';

export function AppProviders({ children }: { children: ReactNode }) {
  return <ThemeProvider>{children}</ThemeProvider>;
}
