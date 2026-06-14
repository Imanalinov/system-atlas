// Отвечает за компактное отображение статусов и ошибок.

import { cn } from '@/shared/lib/utils';

type Props = {
  message?: string;
  tone?: 'neutral' | 'error' | 'success';
};

export function StatusMessage({ message, tone = 'neutral' }: Props) {
  if (!message) return null;

  return (
    <div
      role="status"
      className={cn(
        'rounded-md border px-3 py-2 text-sm',
        tone === 'error' && 'border-destructive/30 bg-destructive/10 text-destructive',
        tone === 'success' &&
          'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        tone === 'neutral' && 'bg-muted text-muted-foreground border-transparent',
      )}
    >
      {message}
    </div>
  );
}
