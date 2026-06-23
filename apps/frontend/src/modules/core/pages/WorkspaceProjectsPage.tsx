// Отвечает за список проектов внутри выбранного workspace.

import { ArrowRight, FolderKanban, Lock, Network, Settings, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateProject } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { ProjectSettingsDialog } from '../components/ProjectSettingsDialog';
import { getProjectTypeMeta } from '../projectTypeMeta';
import { mainApi } from '../api';
import type { Project, Workspace } from '../types';

// Форматирует дату и время последнего изменения проекта в локальный читаемый вид.
const formatUpdatedAt = (value?: string) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const formatted = date.toLocaleString('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `Updated ${formatted}`;
};

export function WorkspaceProjectsPage() {
  const { workspaceId = '' } = useParams();
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [creatingProduct, setCreatingProduct] = useState<'diagrams' | null>(null);
  const [openingProjectId, setOpeningProjectId] = useState<string | null>(null);
  const [settingsProject, setSettingsProject] = useState<Project | null>(null);
  // Превью первой диаграммы проекта (data URL); ключ — projectId.
  const [previews, setPreviews] = useState<Record<string, string | null>>({});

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

  // Подтягиваем превью первой диаграммы каждого проекта (отдельно от основной загрузки, не блокируя список).
  useEffect(() => {
    if (!projects.length) return;
    let active = true;

    Promise.all(
      projects.map(async (project) => {
        try {
          const diagrams = await mainApi.getDiagrams(project.id);
          return [project.id, diagrams[0]?.previewImage ?? null] as const;
        } catch {
          return [project.id, null] as const;
        }
      }),
    ).then((entries) => {
      if (active) setPreviews((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    });

    return () => {
      active = false;
    };
  }, [projects]);

  const createDiagramProject = async () => {
    if (!workspace) return;

    setError('');
    setCreatingProduct('diagrams');
    try {
      // Имя не передаём — backend присвоит имя по умолчанию ("Unnamed N").
      const project = await mainApi.createProject(workspaceId, {
        type: 'DIAGRAM',
      });
      const diagram = await mainApi.createDiagram(project.id, {
        name: 'Payment flow',
      });
      navigate(`/diagrams/editor/${diagram.id}`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setCreatingProduct(null);
    }
  };

  // Клик по проекту открывает canvas его диаграммы; если диаграмм нет — создаёт пустую.
  const openProjectCanvas = async (project: Project) => {
    setError('');
    setOpeningProjectId(project.id);
    try {
      const diagrams = await mainApi.getDiagrams(project.id);
      const target = diagrams[0] ?? (await mainApi.createDiagram(project.id, { name: project.name }));
      navigate(`/diagrams/editor/${target.id}`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setOpeningProjectId(null);
    }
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
      />

      <StatusMessage message={error} tone="error" />

      <section className="mt-4 grid gap-6">
        <div className="grid gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Products</h2>
              <p className="text-muted-foreground text-sm">
                Choose a product to create a project and open its editor.
              </p>
            </div>
            {workspace ? (
              <Badge variant="outline" className="gap-1.5">
                <ShieldCheck className="size-3.5" />
                Security-first workspace
              </Badge>
            ) : null}
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <Card className="gap-4 rounded-lg py-5">
              <CardHeader className="gap-2 px-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-md">
                    <Network className="size-5" />
                  </span>
                  <Badge variant="secondary">MVP</Badge>
                </div>
                <div className="grid gap-1">
                  <CardTitle className="text-base">Diagrams</CardTitle>
                  <CardDescription>
                    Payment flow схемы для документации, share и будущего embed.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 px-5">
                {!canCreate && workspace ? (
                  <p className="text-muted-foreground flex items-center gap-2 text-xs">
                    <Lock className="size-3.5" />
                    Только OWNER или ADMIN могут создавать проекты
                  </p>
                ) : null}
                <Button
                  type="button"
                  onClick={createDiagramProject}
                  disabled={!canCreate || creatingProduct === 'diagrams' || isLoading}
                  className="w-full justify-between"
                >
                  <span>{creatingProduct === 'diagrams' ? 'Creating...' : 'Start diagram'}</span>
                  <ArrowRight />
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="grid gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <FolderKanban className="size-5" />
              Existing projects
            </h2>
            <p className="text-muted-foreground text-sm">Open a project to jump straight into its canvas.</p>
          </div>

          {isLoading ? <p className="text-muted-foreground text-sm">Loading projects...</p> : null}
          {!isLoading && !projects.length ? (
            <p className="text-muted-foreground text-sm">No projects yet.</p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {projects.map((project) => {
              const typeMeta = getProjectTypeMeta(project.type);
              const TypeIcon = typeMeta.icon;

              const isOpening = openingProjectId === project.id;
              const preview = previews[project.id];

              return (
                <div key={project.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => openProjectCanvas(project)}
                    disabled={isOpening}
                    className="hover:border-primary/40 flex aspect-square w-full cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-colors disabled:cursor-default disabled:opacity-70"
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
                          {isOpening
                            ? 'Opening canvas...'
                            : formatUpdatedAt(project.updatedAt) ?? 'Open project canvas'}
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
        </div>
      </section>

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
