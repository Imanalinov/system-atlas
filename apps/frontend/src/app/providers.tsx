// Отвечает за подключение router-независимых глобальных providers приложения.

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { shouldRetryQuery } from '@/shared/api/queryRetry';
import { ThemeProvider } from '@/shared/ui/theme-provider';
import { ProjectDirectionsProvider } from '@/modules/core/project-directions/ProjectDirectionsProvider';
import { projectDirections } from './projectDirections';

// Единый server-state клиент: кэш, ретраи и инвалидация запросов к backend.
// refetchOnWindowFocus выключен: фоновые перезагрузки опасны для канона доски редактора.
const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
    },
  });

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ProjectDirectionsProvider registry={projectDirections}>
          {children}
        </ProjectDirectionsProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
