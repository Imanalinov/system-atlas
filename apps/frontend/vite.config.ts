// Отвечает за конфигурацию сборщика Vite для frontend-приложения.

/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const environment = mode === 'development' ? 'local' : mode;

  // HMR за reverse proxy: задаётся только в docker, обычный `pnpm dev` не затрагивается.
  const hmrHost = process.env.VITE_HMR_HOST;
  const usePolling = process.env.VITE_USE_POLLING === 'true';

  return {
    envDir: `env/${environment}`,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    // Сохраняем browser baseline Vite 6; повышение target требует отдельного решения.
    build: {
      target: ['chrome87', 'edge88', 'firefox78', 'safari14'],
    },
    server: {
      host: true,
      port: 5173,
      ...(usePolling ? { watch: { usePolling: true } } : {}),
      ...(hmrHost ? { hmr: { host: hmrHost, clientPort: 80 }, allowedHosts: [hmrHost] } : {}),
    },
    // Vitest: чистая логика (сторы/утилиты) гоняется в node-окружении без jsdom.
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}'],
    },
  };
});
