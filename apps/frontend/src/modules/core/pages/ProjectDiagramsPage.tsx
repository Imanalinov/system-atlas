// Отвечает за список файлов-диаграмм внутри проекта-папки.

import { FileText, Lock, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateDiagram } from '@/shared/types/roles';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';
import type { DiagramSummary, Project, Workspace } from '../types';

// Форматирует время последнего изменения файла в относительный читаемый вид.
const formatUpdatedAt = (value?: string) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return 'Updated just now';
  if (minutes < 60) return `Updated ${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Updated ${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `Updated ${days}d ago`;
  return `Updated ${date.toLocaleDateString('en-CA')}`;
};

export function ProjectDiagramsPage() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [diagrams, setDiagrams] = useState<DiagramSummary[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  const canCreate = canCreateDiagram(workspace?.role);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const projectData = await mainApi.getProject(projectId);
      setProject(projectData);
      const [workspaceData, diagramData] = await Promise.all([
        mainApi.getWorkspace(projectData.workspaceId),
        mainApi.getDiagrams(projectId),
      ]);
      setWorkspace(workspaceData);
      setDiagrams(diagramData);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (projectId) load();
  }, [load, projectId]);

  // Создаёт новый файл-диаграмму с именем по умолчанию и сразу открывает редактор.
  const createDiagram = async () => {
    setError('');
    setIsCreating(true);
    try {
      const diagram = await mainApi.createDiagram(projectId, {
        name: `Untitled ${diagrams.length + 1}`,
      });
      navigate(`/diagrams/editor/${diagram.id}`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setIsCreating(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Project"
        title={project?.name ?? 'Diagrams'}
        description={project?.description ?? null}
        action={
          <div className="flex items-center gap-2">
            {workspace ? (
              <Button asChild variant="outline" size="sm">
                <Link to={`/main/workspaces/${workspace.id}/projects`}>Back to projects</Link>
              </Button>
            ) : null}
            {canCreate ? (
              <Button type="button" size="sm" onClick={createDiagram} disabled={isCreating}>
                <Plus />
                {isCreating ? 'Creating...' : 'New diagram'}
              </Button>
            ) : null}
          </div>
        }
      />

      <StatusMessage message={error} tone="error" />

      {isLoading ? <p className="text-muted-foreground text-sm">Loading diagrams...</p> : null}

      {!isLoading && !diagrams.length ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-14 text-center">
          <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-xl">
            <FileText className="size-6" />
          </span>
          <div className="grid gap-1">
            <p className="font-medium">No diagrams yet</p>
            <p className="text-muted-foreground text-sm">
              {canCreate ? (
                'Create your first diagram in this project.'
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="size-3.5" />
                  VIEWER может только читать диаграммы
                </span>
              )}
            </p>
          </div>
          {canCreate ? (
            <Button type="button" onClick={createDiagram} disabled={isCreating}>
              <Plus />
              {isCreating ? 'Creating...' : 'New diagram'}
            </Button>
          ) : null}
        </div>
      ) : null}

      {diagrams.length ? (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {diagrams.map((diagram) => (
            <Link
              key={diagram.id}
              to={`/diagrams/editor/${diagram.id}`}
              className="group hover:border-primary/40 flex aspect-square w-full cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-colors"
            >
              <div className="bg-muted/30 relative flex flex-1 items-center justify-center overflow-hidden">
                {diagram.previewImage ? (
                  <img
                    src={diagram.previewImage}
                    alt=""
                    loading="lazy"
                    className="size-full object-contain"
                  />
                ) : (
                  <span className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-lg">
                    <FileText className="size-6" />
                  </span>
                )}
              </div>
              <div className="grid gap-1 border-t p-3">
                <strong className="line-clamp-1 text-sm font-medium">{diagram.name}</strong>
                <span className="text-muted-foreground truncate text-xs">
                  {formatUpdatedAt(diagram.updatedAt) ?? diagram.description ?? 'Open canvas'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : null}
    </>
  );
}
