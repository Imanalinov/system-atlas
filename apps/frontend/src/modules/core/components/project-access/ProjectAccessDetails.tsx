// Показывает правило доступа выбранного проекта, итоговую видимость и явные доступы.

import { Check, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import {
  countEffectiveProjectMembers,
  projectIsWorkspaceWide,
} from '../../projectAccess';
import type {
  ProjectAccessMode,
  ProjectAccessOverviewItem,
  WorkspaceAccessOverview,
  WorkspaceMember,
} from '../../types';
import { ProjectGrantsSection } from './ProjectGrantsSection';

type ProjectAccessDetailsProps = {
  project: ProjectAccessOverviewItem;
  overview: WorkspaceAccessOverview;
  members: WorkspaceMember[];
  busy: boolean;
  onModeChange: (value: ProjectAccessMode) => void;
  onGroupAccessChange: (groupId: string, allowed: boolean) => void;
  onMemberAccessChange: (userId: string, allowed: boolean) => void;
};

export function ProjectAccessDetails({
  project,
  overview,
  members,
  busy,
  onModeChange,
  onGroupAccessChange,
  onMemberAccessChange,
}: ProjectAccessDetailsProps) {
  const { t } = useTranslation('core');
  const isWorkspaceWide = projectIsWorkspaceWide(
    project,
    overview.defaultProjectAccess,
  );
  const effectiveMemberCount = countEffectiveProjectMembers(
    project,
    members,
    overview,
  );

  return (
    <div className="min-w-0 p-5 md:p-6">
      <div className="mb-5">
        <h2 className="text-lg font-semibold">{project.name}</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {t('projectAccess.projectRuleDescription')}
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {(
          [
            {
              value: 'INHERIT',
              label: t('projectAccess.inherit'),
              description: t('projectAccess.inheritDescription', {
                access:
                  overview.defaultProjectAccess === 'ALL_MEMBERS'
                    ? t('projectAccess.allMembersShort')
                    : t('projectAccess.selectedOnlyShort'),
              }),
            },
            {
              value: 'ALL_MEMBERS',
              label: t('projectAccess.allMembersShort'),
              description: t('projectAccess.projectAllDescription'),
            },
            {
              value: 'RESTRICTED',
              label: t('projectAccess.selectedOnlyShort'),
              description: t('projectAccess.projectRestrictedDescription'),
            },
          ] satisfies Array<{
            value: ProjectAccessMode;
            label: string;
            description: string;
          }>
        ).map((option) => {
          const selected = project.accessMode === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              disabled={busy}
              className={cn(
                'hover:bg-accent/30 focus-visible:border-ring focus-visible:ring-ring/50 rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-60',
                selected && 'border-primary bg-primary/5',
              )}
              onClick={() => onModeChange(option.value)}
            >
              <span className="flex items-start justify-between gap-2">
                <strong className="text-sm font-medium">{option.label}</strong>
                {selected ? (
                  <Check
                    className="text-primary size-4 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
              <span className="text-muted-foreground mt-1.5 block text-xs leading-relaxed">
                {option.description}
              </span>
            </button>
          );
        })}
      </div>

      <section className="bg-muted/45 mt-5 flex items-start gap-3 rounded-xl p-4">
        <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
          <ShieldCheck className="size-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-medium">
            {t('projectAccess.effectiveAccess')}
          </p>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
            {isWorkspaceWide
              ? t('projectAccess.effectiveAllDescription', {
                  source:
                    project.accessMode === 'INHERIT'
                      ? t('projectAccess.sourceWorkspaceRule')
                      : t('projectAccess.sourceProjectRule'),
                })
              : t('projectAccess.effectiveRestrictedDescription', {
                  count: effectiveMemberCount,
                  total: members.length,
                })}
          </p>
        </div>
      </section>

      {!isWorkspaceWide ? (
        <ProjectGrantsSection
          project={project}
          groups={overview.groups}
          members={members}
          busy={busy}
          onGroupAccessChange={onGroupAccessChange}
          onMemberAccessChange={onMemberAccessChange}
        />
      ) : null}
    </div>
  );
}
