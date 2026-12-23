// Показывает и меняет явный доступ к ограниченному проекту: группы и отдельные участники.

import { Users, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui/badge';
import { memberHasAutomaticProjectAccess } from '../../projectAccess';
import type {
  ProjectAccessOverviewItem,
  WorkspaceAccessOverview,
  WorkspaceMember,
} from '../../types';

type ProjectGrantsSectionProps = {
  project: ProjectAccessOverviewItem;
  groups: WorkspaceAccessOverview['groups'];
  members: WorkspaceMember[];
  busy: boolean;
  onGroupAccessChange: (groupId: string, allowed: boolean) => void;
  onMemberAccessChange: (userId: string, allowed: boolean) => void;
};

export function ProjectGrantsSection({
  project,
  groups,
  members,
  busy,
  onGroupAccessChange,
  onMemberAccessChange,
}: ProjectGrantsSectionProps) {
  const { t } = useTranslation('core');
  // Владельцы и админы видят проект по роли, поэтому личный доступ им не настраивается.
  const editableMembers = members.filter(
    (member) => !memberHasAutomaticProjectAccess(member),
  );

  // Группы, через которые участник уже видит проект. Прямой доступ показывает сам чекбокс.
  const inheritedSources = (member: WorkspaceMember) =>
    groups
      .filter(
        (group) =>
          project.groupIds.includes(group.id) &&
          group.memberIds.includes(member.userId),
      )
      .map((group) => group.name);

  return (
    <div className="mt-6 grid gap-6">
      <section>
        <div className="mb-3">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <UsersRound className="size-4" aria-hidden="true" />
            {t('projectAccess.groups')}
          </h3>
          <p className="text-muted-foreground mt-1 text-xs">
            {t('projectAccess.groupsDescription')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {groups.map((group) => (
            <label
              key={group.id}
              className="hover:bg-accent/30 flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors"
            >
              <input
                type="checkbox"
                checked={project.groupIds.includes(group.id)}
                disabled={busy}
                onChange={(event) =>
                  onGroupAccessChange(group.id, event.target.checked)
                }
              />
              {group.name}
            </label>
          ))}
          {groups.length === 0 ? (
            <span className="text-muted-foreground text-sm">
              {t('projectAccess.noGroups')}
            </span>
          ) : null}
        </div>
      </section>

      <section>
        <div className="mb-3">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <Users className="size-4" aria-hidden="true" />
            {t('projectAccess.directMembers')}
          </h3>
          <p className="text-muted-foreground mt-1 text-xs">
            {t('projectAccess.directMembersDescription')}
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {editableMembers.map((member) => {
            const sources = inheritedSources(member);
            return (
              <label
                key={member.userId}
                className="hover:bg-accent/30 flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors"
              >
                <input
                  type="checkbox"
                  checked={project.directMemberIds.includes(member.userId)}
                  disabled={busy}
                  onChange={(event) =>
                    onMemberAccessChange(member.userId, event.target.checked)
                  }
                />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate font-medium">
                    {member.name}
                  </strong>
                  <span className="text-muted-foreground block text-xs">
                    {member.role}
                  </span>
                </span>
                {sources.length ? (
                  <span className="flex min-w-0 flex-wrap justify-end gap-1">
                    {sources.map((source) => (
                      <Badge key={source} variant="outline">
                        {source}
                      </Badge>
                    ))}
                  </span>
                ) : null}
              </label>
            );
          })}
          {editableMembers.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {t('projectAccess.noEditableMembers')}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
