// Подмодуль diagrams: Показывает ошибку сохранения диаграммы и безопасное действие восстановления.

import { ArrowLeft, RefreshCw, RotateCcw, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import type { SaveIssue } from '@/directions/diagrams/editor/lib/saveIssue';

type SaveIssueBannerProps = {
  issue: SaveIssue;
  saving: boolean;
  onRetry: () => void;
  onReload: () => void;
  onLeave: () => void;
};

export function SaveIssueBanner({
  issue,
  saving,
  onRetry,
  onReload,
  onLeave,
}: SaveIssueBannerProps) {
  const { t } = useTranslation('diagrams');

  return (
    <div
      role="alert"
      className="border-destructive/30 bg-destructive/10 text-destructive flex flex-wrap items-center gap-3 border-b px-4 py-2 text-sm"
    >
      <TriangleAlert className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">{issue.message}</span>
      {issue.kind === 'conflict' ? (
        <Button type="button" variant="outline" size="sm" onClick={onReload}>
          <RotateCcw />
          {t('editor.reloadDiagram')}
        </Button>
      ) : issue.kind === 'access' ? (
        <Button type="button" variant="outline" size="sm" onClick={onLeave}>
          <ArrowLeft />
          {t('editor.backToProjects')}
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          disabled={saving}
        >
          <RefreshCw />
          {t('editor.retrySave')}
        </Button>
      )}
    </div>
  );
}
