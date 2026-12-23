// Подмодуль diagrams: Показывает экран вместо редактора, когда диаграмму не удалось загрузить.

import { FileQuestion } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { LoadIssue } from '@/directions/diagrams/editor/lib/loadIssue';
import { Button } from '@/shared/ui/button';

type EditorLoadErrorProps = {
  issue: LoadIssue;
  retrying: boolean;
  onRetry: () => void;
};

export function EditorLoadError({
  issue,
  retrying,
  onRetry,
}: EditorLoadErrorProps) {
  const { t } = useTranslation('diagrams');
  const unavailable = issue === 'unavailable';

  return (
    <main className="bg-background grid h-dvh place-items-center px-6 text-center">
      <section
        className="grid max-w-sm justify-items-center gap-4"
        role="alert"
      >
        <span className="bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-xl">
          <FileQuestion className="size-5" />
        </span>
        <div className="grid gap-1">
          <h1 className="text-lg font-semibold">
            {unavailable
              ? t('editor.loadUnavailableTitle')
              : t('editor.loadFailedTitle')}
          </h1>
          <p className="text-muted-foreground text-sm">
            {unavailable
              ? t('editor.loadUnavailableDescription')
              : t('editor.loadFailedDescription')}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {unavailable ? null : (
            <Button type="button" onClick={onRetry} disabled={retrying}>
              {t('editor.retryLoading')}
            </Button>
          )}
          <Button asChild variant={unavailable ? 'default' : 'outline'}>
            <Link to="/">{t('editor.backToProjects')}</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
