// Отвечает за конфигурацию сборщика Vite для frontend-приложения.

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const environment = mode === 'development' ? 'local' : mode;

  return {
    envDir: `env/${environment}`,
    plugins: [react()],
  };
});
