// Отвечает за список проектов внутри выбранного workspace.

import { FolderKanban, Lock, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../../shared/api/errors';
import { canCreateProject } from '../../../shared/types/roles';
import { StatusMessage } from '../../../shared/ui/StatusMessage';
import { MainLayout } from '../MainLayout';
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
  const disabledReason = useMemo(() => {
    if (!workspace) return '';
    return canCreate ? '' : 'Только OWNER или ADMIN могут создавать проекты';
  }, [canCreate, workspace]);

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
      <section className="content-header">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>{workspace?.name ?? 'Projects'}</h1>
          {workspace ? <p className="muted">Your role: {workspace.role}</p> : null}
        </div>
      </section>

      <StatusMessage message={error} tone="error" />

      <section className="work-grid">
        <form className="create-panel" onSubmit={createProject}>
          <div className="panel-heading">
            <FolderKanban size={18} />
            <h2>Create project</h2>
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
          {disabledReason ? (
            <p className="permission-note">
              <Lock size={15} />
              {disabledReason}
            </p>
          ) : null}
          <button className="primary-button" type="submit" disabled={!canCreate || isCreating}>
            <Plus size={18} />
            {isCreating ? 'Creating...' : 'Create project'}
          </button>
        </form>

        <div className="list-panel">
          <div className="panel-heading">
            <FolderKanban size={18} />
            <h2>Projects</h2>
          </div>
          {isLoading ? <p className="muted">Loading projects...</p> : null}
          {!isLoading && !projects.length ? <p className="muted">No projects yet.</p> : null}
          <div className="resource-list">
            {projects.map((project) => (
              <Link className="resource-row" key={project.id} to={`/projects/${project.id}/diagrams`}>
                <strong>{project.name}</strong>
                <span>{project.description || 'No description'}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}
