// Подмодуль diagrams: Отвечает за явную публикацию, копирование ссылки, ротацию и снятие диаграммы с публикации.
import { useState } from 'react';
import { Copy, ExternalLink, RefreshCw, Unlink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import {
  publishDiagram,
  rotateDiagramPublicId,
  unpublishDiagram,
  updateDiagramPublicationSettings,
} from '../api/publication';
import type { DiagramPublication } from '@/directions/diagrams/core/model/editor';

type PublishDialogProps = {
  diagramId: string;
  publication: DiagramPublication;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPublicationChange: (publication: DiagramPublication) => void;
};

export function PublishDialog({
  diagramId,
  publication,
  open,
  onOpenChange,
  onPublicationChange,
}: PublishDialogProps) {
  const { t } = useTranslation('diagrams');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState<'link' | 'embed' | null>(null);
  const publicUrl = publication.publicId
    ? `${window.location.origin}/p/${publication.publicId}`
    : '';
  const embedCode = publicUrl
    ? `<iframe src="${publicUrl}" title="System Atlas diagram" width="100%" height="600" loading="lazy"></iframe>`
    : '';

  const run = async (action: () => Promise<DiagramPublication>) => {
    setPending(true);
    setError('');
    try {
      onPublicationChange(await action());
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  const copy = async (kind: 'link' | 'embed', value: string) => {
    await navigator.clipboard.writeText(value);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1500);
  };

  const published =
    publication.publicationStatus === 'PUBLISHED' && Boolean(publicUrl);
  const lastViewed = publication.lastViewedAt
    ? new Date(publication.lastViewedAt).toLocaleString()
    : t('publication.neverViewed');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t('publication.title')}</DialogTitle>
          <DialogDescription>
            {published
              ? t('publication.publishedDescription')
              : t('publication.draftWarning')}
          </DialogDescription>
        </DialogHeader>

        {published ? (
          <div className="grid gap-4">
            <div className="bg-muted/30 overflow-hidden rounded-lg border">
              <iframe
                key={`${publication.showTitle}-${publication.allowPanZoom}`}
                src={`${publicUrl}?preview=1`}
                title={t('publication.previewTitle')}
                className="h-72 w-full bg-background"
              />
            </div>
            <div className="grid gap-3 rounded-lg border p-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-muted-foreground text-xs">
                    {t('publication.views')}
                  </p>
                  <p className="text-lg font-semibold">
                    {publication.viewCount}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">
                    {t('publication.lastViewed')}
                  </p>
                  <p className="text-sm font-medium">{lastViewed}</p>
                </div>
              </div>
              <div className="border-t pt-3">
                <p className="mb-2 text-sm font-medium">
                  {t('publication.viewerSettings')}
                </p>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={publication.showTitle}
                    disabled={pending}
                    onChange={(event) =>
                      run(() =>
                        updateDiagramPublicationSettings(diagramId, {
                          showTitle: event.target.checked,
                        }),
                      )
                    }
                  />
                  {t('publication.showTitle')}
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={publication.allowPanZoom}
                    disabled={pending}
                    onChange={(event) =>
                      run(() =>
                        updateDiagramPublicationSettings(diagramId, {
                          allowPanZoom: event.target.checked,
                        }),
                      )
                    }
                  />
                  {t('publication.allowPanZoom')}
                </label>
              </div>
              <p className="text-muted-foreground text-xs">
                {t('publication.analyticsPrivacy')}
              </p>
            </div>
            <div className="grid gap-2">
              <span className="text-sm font-medium">
                {t('publication.publicLink')}
              </span>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input value={publicUrl} readOnly />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => copy('link', publicUrl)}
                >
                  <Copy />
                  {copied === 'link'
                    ? t('publication.copied')
                    : t('publication.copy')}
                </Button>
              </div>
            </div>
            <div className="grid gap-2">
              <span className="text-sm font-medium">
                {t('publication.embedCode')}
              </span>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input value={embedCode} readOnly />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => copy('embed', embedCode)}
                >
                  <Copy />
                  {copied === 'embed'
                    ? t('publication.copied')
                    : t('publication.copy')}
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" asChild>
                <a href={publicUrl} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  {t('publication.open')}
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => run(() => rotateDiagramPublicId(diagramId))}
              >
                <RefreshCw />
                {t('publication.rotate')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={pending}
                onClick={() => run(() => unpublishDiagram(diagramId))}
              >
                <Unlink />
                {t('publication.unpublish')}
              </Button>
            </div>
          </div>
        ) : (
          <DialogFooter>
            <Button
              type="button"
              disabled={pending}
              onClick={() => run(() => publishDiagram(diagramId))}
            >
              {pending ? t('publication.publishing') : t('publication.publish')}
            </Button>
          </DialogFooter>
        )}

        {error ? <p className="text-destructive text-sm">{error}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
