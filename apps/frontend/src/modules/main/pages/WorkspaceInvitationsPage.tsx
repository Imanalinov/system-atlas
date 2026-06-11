// Отвечает за настройки приглашений workspace.

import { Copy, Send, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../../shared/api/errors';
import { canManageInvitations, invitationRoles, type WorkspaceRole } from '../../../shared/types/roles';
import { StatusMessage } from '../../../shared/ui/StatusMessage';
import { MainLayout } from '../MainLayout';
import { mainApi } from '../api';
import type { Workspace, WorkspaceInvitation } from '../types';

const isValidEmail = (value: string) => /\S+@\S+\.\S+/.test(value);

export function WorkspaceInvitationsPage() {
  const { workspaceId = '' } = useParams();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Exclude<WorkspaceRole, 'OWNER'>>('MEMBER');
  const [lastInviteToken, setLastInviteToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  const canManage = canManageInvitations(workspace?.role);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const workspaceData = await mainApi.getWorkspace(workspaceId);
      setWorkspace(workspaceData);
      if (canManageInvitations(workspaceData.role)) {
        const invitationData = await mainApi.getInvitations(workspaceId);
        setInvitations(invitationData);
      }
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (workspaceId) load();
  }, [load, workspaceId]);

  const createInvitation = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLastInviteToken('');

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError('Введите корректный email');
      return;
    }

    setIsCreating(true);
    try {
      const invitation = await mainApi.createInvitation(workspaceId, { email: trimmedEmail, role });
      setInvitations((current) => [invitation, ...current]);
      setLastInviteToken(invitation.inviteToken ?? '');
      setEmail('');
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsCreating(false);
    }
  };

  const copyToken = async () => {
    await navigator.clipboard.writeText(lastInviteToken);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  if (!isLoading && workspace && !canManage) {
    return <Navigate to={`/workspaces/${workspace.id}/projects`} replace />;
  }

  return (
    <MainLayout>
      <section className="content-header">
        <div>
          <p className="eyebrow">Workspace settings</p>
          <h1>Invitations</h1>
          {workspace ? <p className="muted">{workspace.name}</p> : null}
        </div>
      </section>

      <StatusMessage message={error} tone="error" />

      <section className="work-grid">
        <form className="create-panel" onSubmit={createInvitation}>
          <div className="panel-heading">
            <Send size={18} />
            <h2>Invite member</h2>
          </div>
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="field">
            <span>Role</span>
            <select value={role} onChange={(event) => setRole(event.target.value as Exclude<WorkspaceRole, 'OWNER'>)}>
              {invitationRoles.map((availableRole) => (
                <option key={availableRole} value={availableRole}>
                  {availableRole}
                </option>
              ))}
            </select>
          </label>
          <p className="permission-note">
            <ShieldAlert size={15} />
            OWNER нельзя выбрать для invitation
          </p>
          <button className="primary-button" type="submit" disabled={isCreating}>
            <Send size={18} />
            {isCreating ? 'Creating...' : 'Create invitation'}
          </button>

          {lastInviteToken ? (
            <div className="token-box">
              <span>Invite token</span>
              <code>{lastInviteToken}</code>
              <button className="icon-text-button" type="button" onClick={copyToken}>
                <Copy size={16} />
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          ) : null}
        </form>

        <div className="list-panel">
          <div className="panel-heading">
            <Send size={18} />
            <h2>Pending invitations</h2>
          </div>
          {isLoading ? <p className="muted">Loading invitations...</p> : null}
          {!isLoading && !invitations.length ? <p className="muted">No pending invitations.</p> : null}
          <div className="resource-list">
            {invitations.map((invitation) => (
              <div className="resource-row" key={invitation.id}>
                <strong>{invitation.email}</strong>
                <span>
                  {invitation.role} · {invitation.status ?? 'PENDING'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}
