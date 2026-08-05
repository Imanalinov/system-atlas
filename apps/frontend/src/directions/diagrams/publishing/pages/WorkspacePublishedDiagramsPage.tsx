// Показывает участнику workspace все опубликованные диаграммы и агрегированную статистику просмотров.

import { ExternalLink, Eye, Settings2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/modules/core/components/PageHeader';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import {
  getWorkspacePublishedDiagrams,
  type PublishedDiagram,
} from '../api/publication';

export function WorkspacePublishedDiagramsPage() {
  const { t } = useTranslation(['diagrams', 'core']);
  const { workspaceId = '' } = useParams();
  const [diagrams, setDiagrams] = useState<PublishedDiagram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getWorkspacePublishedDiagrams(workspaceId)
      .then((result) => {
        if (active) setDiagrams(result);
      })
      .catch((caught) => {
        if (active) setError(getFriendlyErrorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const formatDate = (value: string | null) =>
    value ? new Date(value).toLocaleString() : t('publishedPage.never');

  return (
    <div>
      <PageHeader
        backLink={{
          to: '..',
          label: t('core:settings.back'),
        }}
        eyebrow={t('publishedPage.eyebrow')}
        title={t('publishedPage.title')}
        description={t('publishedPage.description')}
      />
      <StatusMessage message={error} tone="error" />
      {loading ? (
        <p className="text-muted-foreground text-sm">
          {t('publishedPage.loading')}
        </p>
      ) : diagrams.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="font-medium">{t('publishedPage.emptyTitle')}</p>
          <p className="text-muted-foreground mt-1 text-sm">
            {t('publishedPage.emptyDescription')}
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {diagrams.map((diagram) => {
            const publicUrl = `/p/${diagram.publicId}`;
            return (
              <article
                key={diagram.id}
                className="bg-card grid gap-4 rounded-lg border p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold">{diagram.name}</h2>
                    <Badge variant="secondary">
                      {t('publishedPage.published')}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {diagram.projectName}
                  </p>
                  <div className="text-muted-foreground mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <Eye className="size-3.5" />
                      {t('publishedPage.views', {
                        count: diagram.viewCount,
                      })}
                    </span>
                    <span>
                      {t('publishedPage.lastViewed', {
                        date: formatDate(diagram.lastViewedAt),
                      })}
                    </span>
                    <span>
                      {t('publishedPage.publishedAt', {
                        date: formatDate(diagram.publishedAt),
                      })}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="outline">
                      {diagram.showTitle
                        ? t('publishedPage.titleVisible')
                        : t('publishedPage.titleHidden')}
                    </Badge>
                    <Badge variant="outline">
                      {diagram.allowPanZoom
                        ? t('publishedPage.panZoomEnabled')
                        : t('publishedPage.panZoomDisabled')}
                    </Badge>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <a href={publicUrl} target="_blank" rel="noreferrer">
                      <ExternalLink />
                      {t('publishedPage.open')}
                    </a>
                  </Button>
                  <Button size="sm" asChild>
                    <Link to={`/diagrams/editor/${diagram.id}`}>
                      <Settings2 />
                      {t('publishedPage.manage')}
                    </Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
