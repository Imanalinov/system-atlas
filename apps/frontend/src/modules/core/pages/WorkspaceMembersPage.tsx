// Отвечает за управление участниками workspace: список, смена ролей, удаление.

import { Trash2, UserCog } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import {
  canManageInvitations,
  invitationRoles,
  type WorkspaceRole,
} from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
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
import type { Workspace, WorkspaceMember } from '../types';

export function WorkspaceMembersPage() {
  const { workspaceId = '' } = useParams();
  const { currentUser } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const canManage = canManageInvitations(workspace?.role);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const workspaceData = await mainApi.getWorkspace(workspaceId);
      setWorkspace(workspaceData);
      if (canManageInvitations(workspaceData.role)) {
        const memberData = await mainApi.getMembers(workspaceId);
        setMembers(memberData);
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

  if (!isLoading && workspace && !canManage) {
    return <Navigate to={`/main/workspaces/${workspace.id}/projects`} replace />;
  }

  return (
    <>
      <PageHeader
        eyebrow="Workspace settings"
        title="Members"
        description={workspace?.name ?? null}
      />

      <StatusMessage message={error} tone="error" />

      <section className="mt-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCog className="size-4" />
              Members
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground text-sm">Loading members...</p>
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
                          <span className="text-muted-foreground text-xs">(you)</span>
                        ) : null}
                      </div>
                      <span className="text-muted-foreground truncate text-xs">{member.email}</span>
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
                          aria-label="Remove member"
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
      </section>
    </>
  );
}
