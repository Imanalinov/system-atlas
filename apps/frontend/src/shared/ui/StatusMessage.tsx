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
        tone === 'success' && 'border-success/30 bg-success/10 text-success-foreground',
        tone === 'neutral' && 'bg-muted text-muted-foreground border-transparent',
      )}
    >
      {message}
    </div>
  );
}
