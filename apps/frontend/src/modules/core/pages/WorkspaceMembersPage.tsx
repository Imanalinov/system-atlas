// Отвечает за участников workspace: список, смена ролей, удаление, приглашения (создание + pending).

import { Copy, Send, ShieldAlert, Trash2, UserCog } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import {
  canManageInvitations,
  invitationRoles,
  type WorkspaceRole,
} from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { useAuth } from '../../auth/authContext';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';
import type { Workspace, WorkspaceInvitation, WorkspaceMember } from '../types';

const isValidEmail = (value: string) => /\S+@\S+\.\S+/.test(value);

export function WorkspaceMembersPage() {
  const { t } = useTranslation(['core', 'common']);
  const { workspaceId = '' } = useParams();
  const { currentUser } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, 'OWNER'>>('MEMBER');
  const [lastInviteToken, setLastInviteToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [busyInvitationId, setBusyInvitationId] = useState<string | null>(null);

  const canManage = canManageInvitations(workspace?.role);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const workspaceData = await mainApi.getWorkspace(workspaceId);
      setWorkspace(workspaceData);
      if (canManageInvitations(workspaceData.role)) {
        const [memberData, invitationData] = await Promise.all([
          mainApi.getMembers(workspaceId),
          mainApi.getInvitations(workspaceId),
        ]);
        setMembers(memberData);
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

  const changeRole = async (userId: string, role: Exclude<WorkspaceRole, 'OWNER'>) => {
    setError('');
    setBusyUserId(userId);
    try {
      await mainApi.updateMemberRole(workspaceId, userId, role);
      await load();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setBusyUserId(null);
    }
  };

  const removeMember = async (userId: string) => {
    setError('');
    setBusyUserId(userId);
    try {
      await mainApi.removeMember(workspaceId, userId);
      await load();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setBusyUserId(null);
    }
  };

  const createInvitation = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLastInviteToken('');

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError(t('members.emailInvalid'));
      return;
    }

    setIsCreating(true);
    try {
      const invitation = await mainApi.createInvitation(workspaceId, {
        email: trimmedEmail,
        role: inviteRole,
      });
      setInvitations((current) => [invitation, ...current]);
      setLastInviteToken(invitation.inviteToken ?? '');
      setEmail('');
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsCreating(false);
    }
  };

  const revokeInvitation = async (invitationId: string) => {
    setError('');
    setBusyInvitationId(invitationId);
    try {
      await mainApi.revokeInvitation(workspaceId, invitationId);
      setInvitations((current) =>
        current.filter((invitation) => invitation.id !== invitationId),
      );
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setBusyInvitationId(null);
    }
  };

  const copyToken = async () => {
    await navigator.clipboard.writeText(lastInviteToken);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  if (!isLoading && workspace && !canManage) {
    return <Navigate to={`/main/workspaces/${workspace.id}/projects`} replace />;
  }

  return (
    <>
      <PageHeader
        backLink={{
          to: '..',
          label: t('settings.back'),
        }}
        eyebrow={t('members.eyebrow')}
        title={t('members.title')}
        description={workspace?.name ?? null}
      />

      <StatusMessage message={error} tone="error" />

      <section className="mt-4 grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Send className="size-4" />
              {t('members.inviteTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4" onSubmit={createInvitation}>
              <div className="grid gap-2">
                <Label htmlFor="invite-email">{t('common:field.email')}</Label>
                <Input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label>{t('members.role')}</Label>
                <Select
                  value={inviteRole}
                  onValueChange={(value) =>
                    setInviteRole(value as Exclude<WorkspaceRole, 'OWNER'>)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {invitationRoles.map((availableRole) => (
                      <SelectItem key={availableRole} value={availableRole}>
                        {availableRole}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-muted-foreground flex items-center gap-2 text-xs">
                <ShieldAlert className="size-3.5" />
                {t('members.ownerNote')}
              </p>
              <Button type="submit" disabled={isCreating}>
                <Send />
                {isCreating ? t('common:action.creating') : t('members.inviteSubmit')}
              </Button>

              {lastInviteToken ? (
                <div className="bg-muted/50 grid gap-2 rounded-lg border p-3">
                  <span className="text-muted-foreground text-xs font-medium">
                    {t('members.inviteToken')}
                  </span>
                  <code className="text-foreground font-mono break-all text-xs">
                    {lastInviteToken}
                  </code>
                  <Button type="button" variant="outline" size="sm" onClick={copyToken}>
                    <Copy />
                    {copied ? t('members.copied') : t('members.copy')}
                  </Button>
                </div>
              ) : null}
            </form>
          </CardContent>
        </Card>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCog className="size-4" />
                {t('members.title')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-muted-foreground text-sm">{t('members.loadingMembers')}</p>
              ) : null}
              <div className="grid gap-2">
                {members.map((member) => {
                  const isOwner = member.role === 'OWNER';
                  const isSelf = member.userId === currentUser?.id;
                  const locked = isOwner || isSelf || busyUserId === member.userId;
                  const initials = member.name
                    .split(' ')
                    .map((part) => part[0])
                    .filter(Boolean)
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();

                  return (
                    <div
                      key={member.userId}
                      className="flex items-center gap-3 rounded-lg border p-3"
                    >
                      <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                        {initials || '?'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <strong className="truncate text-sm font-medium">{member.name}</strong>
                          {isSelf ? (
                            <span className="text-muted-foreground text-xs">{t('members.you')}</span>
                          ) : null}
                        </div>
                        <span className="text-muted-foreground truncate text-xs">
                          {member.email}
                        </span>
                      </div>

                      {isOwner || isSelf ? (
                        <Badge variant="secondary">{member.role}</Badge>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Select
                            value={member.role}
                            onValueChange={(value) =>
                              changeRole(member.userId, value as Exclude<WorkspaceRole, 'OWNER'>)
                            }
                            disabled={locked}
                          >
                            <SelectTrigger className="w-28">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {invitationRoles.map((role) => (
                                <SelectItem key={role} value={role}>
                                  {role}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            aria-label={t('members.removeAria')}
                            disabled={locked}
                            onClick={() => removeMember(member.userId)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('members.pendingTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-muted-foreground text-sm">{t('members.loadingInvitations')}</p>
              ) : null}
              {!isLoading && !invitations.length ? (
                <p className="text-muted-foreground text-sm">{t('members.noPending')}</p>
              ) : null}
              <div className="grid gap-2">
                {invitations.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="min-w-0">
                      <strong className="block truncate text-sm font-medium">
                        {invitation.email}
                      </strong>
                      <span className="text-muted-foreground text-xs">
                        {invitation.status ?? 'PENDING'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{invitation.role}</Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        aria-label={t('members.revokeAria')}
                        disabled={busyInvitationId === invitation.id}
                        onClick={() => revokeInvitation(invitation.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </>
  );
}
