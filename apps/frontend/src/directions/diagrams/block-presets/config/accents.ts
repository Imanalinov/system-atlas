// Подмодуль diagrams: Отвечает за курируемый реестр цветовых акцентов пресетов: токен -> tailwind-классы контейнера иконки.

export const BLOCK_ACCENTS: Record<string, string> = {
  indigo: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  slate: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
  sky: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  teal: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
  orange: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
  fuchsia: 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400',
  cyan: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
};

export const BLOCK_ACCENT_TOKENS = Object.keys(BLOCK_ACCENTS);

export const DEFAULT_BLOCK_ACCENT = 'slate';

export const resolveBlockAccent = (token?: string | null): string =>
  (token ? BLOCK_ACCENTS[token] : undefined) ??
  BLOCK_ACCENTS[DEFAULT_BLOCK_ACCENT];
