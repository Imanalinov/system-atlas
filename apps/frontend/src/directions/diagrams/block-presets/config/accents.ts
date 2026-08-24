// Подмодуль diagrams: Отвечает за курируемый реестр цветовых акцентов пресетов: токен -> tailwind-классы контейнера иконки.

export const BLOCK_ACCENTS: Record<string, string> = {
  indigo: 'bg-primary/10 text-primary',
  slate: 'bg-muted text-muted-foreground',
  sky: 'bg-canvas-blue/10 text-canvas-blue-foreground',
  violet: 'bg-canvas-pink/10 text-canvas-pink-foreground',
  amber: 'bg-canvas-yellow/10 text-canvas-yellow-foreground',
  emerald: 'bg-canvas-green/10 text-canvas-green-foreground',
  rose: 'bg-canvas-pink/10 text-canvas-pink-foreground',
  blue: 'bg-canvas-blue/10 text-canvas-blue-foreground',
  teal: 'bg-canvas-green/10 text-canvas-green-foreground',
  orange: 'bg-canvas-yellow/10 text-canvas-yellow-foreground',
  fuchsia: 'bg-canvas-pink/10 text-canvas-pink-foreground',
  cyan: 'bg-canvas-blue/10 text-canvas-blue-foreground',
};

export const BLOCK_ACCENT_TOKENS = Object.keys(BLOCK_ACCENTS);

export const DEFAULT_BLOCK_ACCENT = 'slate';

export const resolveBlockAccent = (token?: string | null): string =>
  (token ? BLOCK_ACCENTS[token] : undefined) ??
  BLOCK_ACCENTS[DEFAULT_BLOCK_ACCENT];
