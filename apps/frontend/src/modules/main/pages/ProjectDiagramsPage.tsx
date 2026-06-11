// Отвечает за список diagram pages внутри project.

import { FilePlus2, Layers, Lock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../../shared/api/errors';
import { canCreateDiagram } from '../../../shared/types/roles';
import { StatusMessage } from '../../../shared/ui/StatusMessage';
import { MainLayout } from '../MainLayout';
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
      <section className="content-header">
        <div>
          <p className="eyebrow">Project</p>
          <h1>{project?.name ?? 'Diagrams'}</h1>
          {project?.description ? <p className="muted">{project.description}</p> : null}
        </div>
        {workspace ? (
          <Link className="icon-text-button" to={`/workspaces/${workspace.id}/projects`}>
            Back to projects
          </Link>
        ) : null}
      </section>

      <StatusMessage message={error} tone="error" />

      <section className="work-grid">
        <form className="create-panel" onSubmit={createDiagram}>
          <div className="panel-heading">
            <FilePlus2 size={18} />
            <h2>Create diagram</h2>
          </div>
          <label className="field">
            <span>Name</span>
            <input value={name} maxLength={120} onChange={(event) => setName(event.target.value)} disabled={!canCreate} />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea
              value={description}
              maxLength={500}
              onChange={(event) => setDescription(event.target.value)}
              disabled={!canCreate}
            />
          </label>
          {!canCreate && workspace ? (
            <p className="permission-note">
              <Lock size={15} />
              VIEWER может только читать диаграммы
            </p>
          ) : null}
          <button className="primary-button" type="submit" disabled={!canCreate || isCreating}>
            <FilePlus2 size={18} />
            {isCreating ? 'Creating...' : 'Create diagram'}
          </button>
        </form>

        <div className="list-panel">
          <div className="panel-heading">
            <Layers size={18} />
            <h2>Diagram pages</h2>
          </div>
          {isLoading ? <p className="muted">Loading diagrams...</p> : null}
          {!isLoading && !diagrams.length ? <p className="muted">No diagrams yet.</p> : null}
          <div className="resource-list">
            {diagrams.map((diagram) => (
              <Link className="resource-row" key={diagram.id} to={`/diagrams/${diagram.id}`}>
                <strong>{diagram.name}</strong>
                <span>{diagram.description || 'Canvas ready'}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}
