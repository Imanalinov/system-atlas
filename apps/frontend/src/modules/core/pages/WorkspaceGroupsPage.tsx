// Управляет workspace-группами и их текущими участниками.

import { Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canManageInvitations } from '@/shared/types/roles';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { RenameDialog } from '@/shared/ui/RenameDialog';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';
import type {
  Workspace,
  WorkspaceAccessOverview,
  WorkspaceGroup,
  WorkspaceMember,
} from '../types';

export function WorkspaceGroupsPage() {
  const { t } = useTranslation(['core', 'common']);
  const { workspaceId = '' } = useParams();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [overview, setOverview] = useState<WorkspaceAccessOverview | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [renameGroup, setRenameGroup] = useState<WorkspaceGroup | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const workspaceData = await mainApi.getWorkspace(workspaceId);
      setWorkspace(workspaceData);
      if (canManageInvitations(workspaceData.role)) {
        const [memberData, accessData] = await Promise.all([
          mainApi.getMembers(workspaceId),
          mainApi.getAccessOverview(workspaceId),
        ]);
        setMembers(memberData);
        setOverview(accessData);
      }
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!loading && workspace && !canManageInvitations(workspace.role)) {
    return <Navigate to=".." replace />;
  }

  const createGroup = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await mainApi.createGroup(workspaceId, name.trim());
      setName('');
      await load();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const toggleMember = async (
    groupId: string,
    userId: string,
    selected: boolean,
  ) => {
    setBusy(true);
    try {
      if (selected) await mainApi.addGroupMember(workspaceId, groupId, userId);
      else await mainApi.removeGroupMember(workspaceId, groupId, userId);
      await load();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const deleteGroup = async (groupId: string) => {
    setBusy(true);
    try {
      await mainApi.deleteGroup(workspaceId, groupId);
      await load();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        backLink={{
          to: '..',
          label: t('settings.back'),
        }}
        eyebrow={t('groups.eyebrow')}
        title={t('groups.title')}
        description={t('groups.description')}
      />
      <StatusMessage message={error} tone="error" />
      <form className="mb-5 flex max-w-lg gap-2" onSubmit={createGroup}>
        <Input
          value={name}
          maxLength={80}
          placeholder={t('groups.namePlaceholder')}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" disabled={busy || !name.trim()}>
          <Plus />
          {t('groups.create')}
        </Button>
      </form>
      <div className="grid gap-4">
        {overview?.groups.map((group) => (
          <Card key={group.id}>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <UsersRound className="size-4" />
                {group.name}
              </CardTitle>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={t('groups.rename')}
                  onClick={() => setRenameGroup(group)}
                >
                  <Pencil />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={t('groups.delete')}
                  onClick={() => deleteGroup(group.id)}
                >
                  <Trash2 />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {members.map((member) => (
                <label
                  key={member.userId}
                  className="flex items-center gap-2 rounded-md border p-2.5 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={group.memberIds.includes(member.userId)}
                    disabled={busy}
                    onChange={(event) =>
                      toggleMember(
                        group.id,
                        member.userId,
                        event.target.checked,
                      )
                    }
                  />
                  <span className="min-w-0">
                    <strong className="block truncate font-medium">
                      {member.name}
                    </strong>
                    <span className="text-muted-foreground block truncate text-xs">
                      {member.email} · {member.role}
                    </span>
                  </span>
                </label>
              ))}
            </CardContent>
          </Card>
        ))}
        {!loading && overview?.groups.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t('groups.empty')}</p>
        ) : null}
      </div>
      {renameGroup ? (
        <RenameDialog
          open
          onOpenChange={(open) => !open && setRenameGroup(null)}
          title={t('groups.renameTitle')}
          label={t('common:field.name')}
          initialValue={renameGroup.name}
          maxLength={80}
          onSubmit={async (newName) => {
            await mainApi.renameGroup(workspaceId, renameGroup.id, newName);
            await load();
          }}
        />
      ) : null}
    </div>
  );
}
