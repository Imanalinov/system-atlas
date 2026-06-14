// Отвечает за список diagram pages внутри project.

import { FilePlus2, Layers, Lock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateDiagram } from '@/shared/types/roles';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { Textarea } from '@/shared/ui/textarea';
import { MainLayout } from '../MainLayout';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';
import type { DiagramSummary, Project, Workspace } from '../types';

export function ProjectDiagramsPage() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [diagrams, setDiagrams] = useState<DiagramSummary[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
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

  const createDiagram = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (!trimmedName || trimmedName.length > 120) {
      setError('Название диаграммы обязательно, максимум 120 символов');
      return;
    }
    if (trimmedDescription.length > 500) {
      setError('Описание диаграммы максимум 500 символов');
      return;
    }

    setIsCreating(true);
    try {
      const diagram = await mainApi.createDiagram(projectId, {
        name: trimmedName,
        description: trimmedDescription || undefined,
      });
      setDiagrams((current) => [diagram, ...current]);
      setName('');
      setDescription('');
      navigate(`/diagrams/${diagram.id}`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <MainLayout>
      <PageHeader
        eyebrow="Project"
        title={project?.name ?? 'Diagrams'}
        description={project?.description ?? null}
        action={
          workspace ? (
            <Button asChild variant="outline" size="sm">
              <Link to={`/workspaces/${workspace.id}/projects`}>Back to projects</Link>
            </Button>
          ) : null
        }
      />

      <StatusMessage message={error} tone="error" />

      <section className="mt-4 grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FilePlus2 className="size-4" />
              Create diagram
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4" onSubmit={createDiagram}>
              <div className="grid gap-2">
                <Label htmlFor="diagram-name">Name</Label>
                <Input
                  id="diagram-name"
                  value={name}
                  maxLength={120}
                  onChange={(event) => setName(event.target.value)}
                  disabled={!canCreate}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="diagram-description">Description</Label>
                <Textarea
                  id="diagram-description"
                  value={description}
                  maxLength={500}
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={!canCreate}
                />
              </div>
              {!canCreate && workspace ? (
                <p className="text-muted-foreground flex items-center gap-2 text-xs">
                  <Lock className="size-3.5" />
                  VIEWER может только читать диаграммы
                </p>
              ) : null}
              <Button type="submit" disabled={!canCreate || isCreating}>
                <FilePlus2 />
                {isCreating ? 'Creating...' : 'Create diagram'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="size-4" />
              Diagram pages
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <p className="text-muted-foreground text-sm">Loading diagrams...</p> : null}
            {!isLoading && !diagrams.length ? (
              <p className="text-muted-foreground text-sm">No diagrams yet.</p>
            ) : null}
            <div className="grid gap-2">
              {diagrams.map((diagram) => (
                <Link
                  key={diagram.id}
                  to={`/diagrams/${diagram.id}`}
                  className="hover:bg-accent grid gap-0.5 rounded-lg border p-3 transition-colors"
                >
                  <strong className="text-sm font-medium">{diagram.name}</strong>
                  <span className="text-muted-foreground truncate text-sm">
                    {diagram.description || 'Canvas ready'}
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
