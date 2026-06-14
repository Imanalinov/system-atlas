// Отвечает за рабочий layout, workspace switcher и основную навигацию.

import { LogOut, Plus, Settings, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../shared/api/errors';
import { canManageInvitations } from '../../shared/types/roles';
import { StatusMessage } from '../../shared/ui/StatusMessage';
import { useAuth } from '../auth/authContext';
import { mainApi } from './api';
import type { Workspace } from './types';

type Props = {
  children: ReactNode;
};

export function MainLayout({ children }: Props) {
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [error, setError] = useState('');
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === workspaceId) ?? workspaces[0],
    [workspaceId, workspaces],
  );

  const loadWorkspaces = useCallback(async () => {
    try {
      const data = await mainApi.getWorkspaces();
      setWorkspaces(data);
      if (!workspaceId && data[0]) {
        navigate(`/workspaces/${data[0].id}/projects`, { replace: true });
      }
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    }
  }, [navigate, workspaceId]);

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  const switchWorkspace = (id: string) => {
    navigate(`/workspaces/${id}/projects`);
  };

  const createWorkspace = async () => {
    const name = newWorkspaceName.trim();
    if (!name || name.length > 80) {
      setError('Название workspace обязательно, максимум 80 символов');
      return;
    }

    setIsCreatingWorkspace(true);
    setError('');
    try {
      const workspace = await mainApi.createWorkspace({ name });
      setNewWorkspaceName('');
      await loadWorkspaces();
      navigate(`/workspaces/${workspace.id}/projects`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsCreatingWorkspace(false);
    }
  };

  return (
    <div className="app-shell">
      <aside className="workspace-sidebar">
        <Link className="workspace-brand" to="/">
          System Atlas
        </Link>

        <div className="workspace-user">
          <span>{currentUser?.name}</span>
          <small>{currentUser?.email}</small>
        </div>

        <label className="field">
          <span>Workspace</span>
          <select
            value={selectedWorkspace?.id ?? ''}
            onChange={(event) => switchWorkspace(event.target.value)}
            disabled={!workspaces.length}
          >
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
        </label>

        <div className="inline-create">
          <input
            aria-label="New workspace name"
            maxLength={80}
            placeholder="New workspace"
            value={newWorkspaceName}
            onChange={(event) => setNewWorkspaceName(event.target.value)}
          />
          <button type="button" onClick={createWorkspace} disabled={isCreatingWorkspace} aria-label="Create workspace">
            <Plus size={16} />
          </button>
        </div>

        {selectedWorkspace ? (
          <nav className="side-nav">
            <Link to={`/workspaces/${selectedWorkspace.id}/projects`}>
              <Users size={16} />
              Projects
            </Link>
            {canManageInvitations(selectedWorkspace.role) ? (
              <Link to={`/workspaces/${selectedWorkspace.id}/settings/invitations`}>
                <Settings size={16} />
                Invitations
              </Link>
            ) : null}
          </nav>
        ) : null}

        <StatusMessage message={error} tone="error" />

        <button className="sidebar-logout" type="button" onClick={logout}>
          <LogOut size={16} />
          Logout
        </button>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}
