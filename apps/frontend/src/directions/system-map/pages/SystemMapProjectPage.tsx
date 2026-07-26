// Показывает минимальный project content архитектурного probe system-map.

import { Map } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { PageHeader } from '@/modules/core/components/PageHeader';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import type { SystemMapProject } from '../api/contracts';
import { getSystemMapProject } from '../api/systemMap';

export function SystemMapProjectPage() {
  const { t } = useTranslation('core');
  const { projectId = '' } = useParams();
  const [project, setProject] = useState<SystemMapProject | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!projectId) return;
    let active = true;

    getSystemMapProject(projectId)
      .then((value) => {
        if (active) setProject(value);
      })
      .catch((caught: unknown) => {
        if (active) setError(getFriendlyErrorMessage(caught));
      });

    return () => {
      active = false;
    };
  }, [projectId]);

  return (
    <main className="min-h-screen p-6">
      <PageHeader
        eyebrow={t('projects.type.systemMap')}
        title={project?.name ?? t('projects.loading')}
        description={project?.description}
      />

      <StatusMessage message={error} tone="error" />

      {project ? (
        <Card className="max-w-xl">
          <CardContent className="flex items-center gap-3">
            <span className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg">
              <Map className="size-5" />
            </span>
            <div className="grid gap-1">
              <Badge variant="secondary" className="w-fit">
                {project.status}
              </Badge>
              <code className="text-muted-foreground text-xs">
                {project.projectId}
              </code>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </main>
  );
}
