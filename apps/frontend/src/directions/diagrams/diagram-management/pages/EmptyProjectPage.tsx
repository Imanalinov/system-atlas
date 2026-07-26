// Подмодуль diagrams: Показывает понятное состояние diagram-проекта без диаграмм и безопасный путь назад.

import { FileQuestion, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { mainApi } from '@/modules/core/api';
import type { Project, Workspace } from '@/modules/core/types';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateDiagram } from '@/shared/types/roles';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import {
  createDiagram as createDiagramRequest,
  getDiagrams,
} from '../api/diagrams';

export function EmptyProjectPage() {
  const { t } = useTranslation('diagrams');
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const projectData = await mainApi.getProject(projectId);
        const [workspaceData, diagrams] = await Promise.all([
          mainApi.getWorkspace(projectData.workspaceId),
          getDiagrams(projectData.id),
        ]);
        if (ignore) return;
        if (diagrams[0]) {
          navigate(`/diagrams/editor/${diagrams[0].id}`, { replace: true });
          return;
        }
        setProject(projectData);
        setWorkspace(workspaceData);
      } catch (caught) {
        if (!ignore) setError(getFriendlyErrorMessage(caught));
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    void load();
    return () => {
      ignore = true;
    };
  }, [navigate, projectId]);

  const createDiagram = async () => {
    if (!project) return;
    setCreating(true);
    setError('');
    try {
      const diagram = await createDiagramRequest(project.id, {
        name: 'Untitled 1',
      });
      navigate(`/diagrams/editor/${diagram.id}`, { replace: true });
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setCreating(false);
    }
  };

  const projectsPath = workspace
    ? `/main/workspaces/${workspace.id}/projects`
    : '/';

  return (
    <main className="bg-background flex min-h-screen items-center justify-center p-6">
      <section className="grid w-full max-w-lg justify-items-center gap-5 rounded-xl border border-dashed p-10 text-center">
        <span className="bg-muted text-muted-foreground flex size-12 items-center justify-center rounded-xl">
          <FileQuestion className="size-6" />
        </span>
        <div className="grid gap-1">
          <h1 className="text-lg font-semibold">{t('emptyProject.title')}</h1>
          <p className="text-muted-foreground text-sm">
            {project?.name
              ? t('emptyProject.descriptionNamed', { name: project.name })
              : t('emptyProject.description')}
          </p>
        </div>
        {loading ? (
          <p className="text-muted-foreground text-sm">
            {t('emptyProject.loading')}
          </p>
        ) : null}
        <StatusMessage message={error} tone="error" />
        {!loading ? (
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(projectsPath)}
            >
              {t('emptyProject.back')}
            </Button>
            {canCreateDiagram(workspace?.role) && project ? (
              <Button type="button" onClick={createDiagram} disabled={creating}>
                <Plus />
                {creating
                  ? t('emptyProject.creating')
                  : t('emptyProject.create')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}
