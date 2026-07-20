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
                src={publicUrl}
                title={t('publication.previewTitle')}
                className="h-72 w-full bg-background"
              />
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
