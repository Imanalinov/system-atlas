// Отвечает за список проектов внутри выбранного workspace.

import { FolderKanban, Lock, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateProject } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { Textarea } from '@/shared/ui/textarea';
import { MainLayout } from '../MainLayout';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';
import type { Project, Workspace } from '../types';

export function WorkspaceProjectsPage() {
  const { workspaceId = '' } = useParams();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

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

  const createProject = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (!trimmedName || trimmedName.length > 120) {
      setError('Название проекта обязательно, максимум 120 символов');
      return;
    }
    if (trimmedDescription.length > 500) {
      setError('Описание проекта максимум 500 символов');
      return;
    }

    setIsCreating(true);
    try {
      const project = await mainApi.createProject(workspaceId, {
        name: trimmedName,
        description: trimmedDescription || undefined,
      });
      setProjects((current) => [project, ...current]);
      setName('');
      setDescription('');
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <MainLayout>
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

      <section className="mt-4 grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderKanban className="size-4" />
              Create project
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4" onSubmit={createProject}>
              <div className="grid gap-2">
                <Label htmlFor="project-name">Name</Label>
                <Input
                  id="project-name"
                  value={name}
                  maxLength={120}
                  onChange={(event) => setName(event.target.value)}
                  disabled={!canCreate}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="project-description">Description</Label>
                <Textarea
                  id="project-description"
                  value={description}
                  maxLength={500}
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={!canCreate}
                />
              </div>
              {!canCreate && workspace ? (
                <p className="text-muted-foreground flex items-center gap-2 text-xs">
                  <Lock className="size-3.5" />
                  Только OWNER или ADMIN могут создавать проекты
                </p>
              ) : null}
              <Button type="submit" disabled={!canCreate || isCreating}>
                <Plus />
                {isCreating ? 'Creating...' : 'Create project'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Projects</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <p className="text-muted-foreground text-sm">Loading projects...</p> : null}
            {!isLoading && !projects.length ? (
              <p className="text-muted-foreground text-sm">No projects yet.</p>
            ) : null}
            <div className="grid gap-2">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}/diagrams`}
                  className="hover:bg-accent grid gap-0.5 rounded-lg border p-3 transition-colors"
                >
                  <strong className="text-sm font-medium">{project.name}</strong>
                  <span className="text-muted-foreground truncate text-sm">
                    {project.description || 'No description'}
                  </span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>
    </MainLayout>
  );
}
