// Отвечает за список проектов внутри выбранного workspace.

import { FolderPlus, Lock, Network, Plus, Settings } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateProject } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { ProjectSettingsDialog } from '../components/ProjectSettingsDialog';
import { getProjectTypeMeta } from '../projectTypeMeta';
import { mainApi } from '../api';
import type { Project, Workspace } from '../types';

// Форматирует время последнего изменения проекта в относительный читаемый вид.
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

export function WorkspaceProjectsPage() {
  const { workspaceId = '' } = useParams();
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [settingsProject, setSettingsProject] = useState<Project | null>(null);
  // Превью первой диаграммы проекта (data URL, обложка папки); ключ — projectId.
  const [previews, setPreviews] = useState<Record<string, string | null>>({});
  // Количество файлов-диаграмм в проекте; ключ — projectId.
  const [counts, setCounts] = useState<Record<string, number>>({});

  const canCreate = canCreateProject(workspace?.role);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [workspaceData, projectData] = await Promise.all([
        mainApi.getWorkspace(workspaceId),
        mainApi.getProjects(workspaceId),
      ]);
      setWorkspace(workspaceData);
      setProjects(projectData);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (workspaceId) load();
  }, [load, workspaceId]);

  // Подтягиваем обложку (превью первой диаграммы) и счётчик файлов каждого проекта,
  // отдельно от основной загрузки, не блокируя список.
  useEffect(() => {
    if (!projects.length) return;
    let active = true;

    Promise.all(
      projects.map(async (project) => {
        try {
          const diagrams = await mainApi.getDiagrams(project.id);
          return [project.id, diagrams[0]?.previewImage ?? null, diagrams.length] as const;
        } catch {
          return [project.id, null, 0] as const;
        }
      }),
    ).then((entries) => {
      if (!active) return;
      setPreviews((prev) => ({
        ...prev,
        ...Object.fromEntries(entries.map(([id, preview]) => [id, preview])),
      }));
      setCounts((prev) => ({
        ...prev,
        ...Object.fromEntries(entries.map(([id, , count]) => [id, count])),
      }));
    });

    return () => {
      active = false;
    };
  }, [projects]);

  // Быстрый старт: создаёт проект-папку + файл и сразу открывает редактор (без формы).
  const createDiagramProject = async () => {
    if (!workspace) return;

    setError('');
    setIsCreating(true);
    try {
      // Имя не передаём — backend присвоит имя по умолчанию ("Unnamed N").
      const project = await mainApi.createProject(workspaceId, {
        type: 'DIAGRAM',
      });
      const diagram = await mainApi.createDiagram(project.id, {
        name: 'Untitled 1',
      });
      navigate(`/diagrams/editor/${diagram.id}`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setIsCreating(false);
    }
  };

  // Явное создание пустого проекта-папки: открывает список файлов проекта.
  const createEmptyProject = async () => {
    if (!workspace) return;

    setError('');
    setIsCreating(true);
    try {
      const project = await mainApi.createProject(workspaceId, {
        type: 'DIAGRAM',
      });
      navigate(`/main/projects/${project.id}/diagrams`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setIsCreating(false);
    }
  };

  // Клик по проекту открывает список его файлов-диаграмм (папку).
  const openProjectFolder = (project: Project) => {
    navigate(`/main/projects/${project.id}/diagrams`);
  };

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={workspace?.name ?? 'Projects'}
        description={
          workspace ? (
            <span className="inline-flex items-center gap-2">
              Your role
              <Badge variant="secondary">{workspace.role}</Badge>
            </span>
          ) : null
        }
        action={
          canCreate ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={createEmptyProject}
                disabled={isCreating || isLoading}
              >
                <FolderPlus />
                New project
              </Button>
              <Button type="button" onClick={createDiagramProject} disabled={isCreating || isLoading}>
                <Plus />
                {isCreating ? 'Creating...' : 'New diagram'}
              </Button>
            </div>
          ) : null
        }
      />

      <StatusMessage message={error} tone="error" />

      {isLoading ? <p className="text-muted-foreground text-sm">Loading projects...</p> : null}

      {!isLoading && !projects.length ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-14 text-center">
          <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-xl">
            <Network className="size-6" />
          </span>
          <div className="grid gap-1">
            <p className="font-medium">No projects yet</p>
            <p className="text-muted-foreground text-sm">
              {canCreate ? (
                'Create your first diagram to get started.'
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="size-3.5" />
                  Только OWNER или ADMIN могут создавать проекты
                </span>
              )}
            </p>
          </div>
          {canCreate ? (
            <Button type="button" onClick={createDiagramProject} disabled={isCreating}>
              <Plus />
              {isCreating ? 'Creating...' : 'New diagram'}
            </Button>
          ) : null}
        </div>
      ) : null}

      {projects.length ? (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {projects.map((project) => {
            const typeMeta = getProjectTypeMeta(project.type);
            const TypeIcon = typeMeta.icon;

            const preview = previews[project.id];
            const count = counts[project.id];
            const fileLabel =
              count === undefined ? null : count === 1 ? '1 file' : `${count} files`;

            return (
              <div key={project.id} className="group relative">
                <button
                  type="button"
                  onClick={() => openProjectFolder(project)}
                  className="hover:border-primary/40 flex aspect-square w-full cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-colors"
                >
                  <div className="bg-muted/30 relative flex flex-1 items-center justify-center overflow-hidden">
                    {preview ? (
                      <img
                        src={preview}
                        alt=""
                        loading="lazy"
                        className="size-full object-contain"
                      />
                    ) : (
                      <span className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-lg">
                        <TypeIcon className="size-6" />
                      </span>
                    )}
                  </div>
                  <div className="grid gap-1.5 border-t p-3">
                    <Badge variant="secondary" className="w-fit">
                      {typeMeta.label}
                    </Badge>
                    <div className="grid gap-1">
                      <strong className="line-clamp-1 text-sm font-medium">{project.name}</strong>
                      <span className="text-muted-foreground text-xs">
                        {[fileLabel, formatUpdatedAt(project.updatedAt)]
                          .filter(Boolean)
                          .join(' · ') || 'Open folder'}
                      </span>
                    </div>
                  </div>
                </button>

                {canCreate ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-foreground bg-background/80 absolute top-2 right-2 size-8 opacity-0 backdrop-blur-sm transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                    aria-label="Project settings"
                    onClick={() => setSettingsProject(project)}
                  >
                    <Settings className="size-4" />
                  </Button>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {settingsProject ? (
        <ProjectSettingsDialog
          project={settingsProject}
          role={workspace?.role}
          open={settingsProject !== null}
          onOpenChange={(open) => {
            if (!open) setSettingsProject(null);
          }}
          onUpdated={(updated) => {
            setProjects((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item)),
            );
          }}
          onDeleted={(deleted) => {
            setProjects((prev) => prev.filter((item) => item.id !== deleted.id));
          }}
        />
      ) : null}
    </>
  );
}
