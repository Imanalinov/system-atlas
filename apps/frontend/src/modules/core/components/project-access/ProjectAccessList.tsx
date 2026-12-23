// Показывает проекты workspace с кратким итогом правила доступа и выбирает проект для настройки.

import { ChevronRight, FolderLock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import type {
  ProjectAccessOverviewItem,
  WorkspaceDefaultProjectAccess,
} from '../../types';

type ProjectAccessListProps = {
  projects: ProjectAccessOverviewItem[];
  selectedProjectId?: string;
  defaultProjectAccess: WorkspaceDefaultProjectAccess;
  onSelect: (projectId: string) => void;
};

export function ProjectAccessList({
  projects,
  selectedProjectId,
  defaultProjectAccess,
  onSelect,
}: ProjectAccessListProps) {
  const { t } = useTranslation('core');

  const projectSummary = (project: ProjectAccessOverviewItem) => {
    if (project.accessMode === 'INHERIT') {
      return t('projectAccess.projectSummaryInherited', {
        access:
          defaultProjectAccess === 'ALL_MEMBERS'
            ? t('projectAccess.allMembersShort')
            : t('projectAccess.selectedOnlyShort'),
      });
    }
    return project.accessMode === 'ALL_MEMBERS'
      ? t('projectAccess.allMembersShort')
      : t('projectAccess.selectedOnlyShort');
  };

  return (
    <div className="border-b lg:border-r lg:border-b-0">
      {projects.map((project) => {
        const selected = project.id === selectedProjectId;
        return (
          <button
            key={project.id}
            type="button"
            aria-pressed={selected}
            className={cn(
              'hover:bg-accent/30 focus-visible:ring-ring/50 flex w-full items-center gap-3 border-b px-4 py-3.5 text-left outline-none last:border-b-0 focus-visible:ring-[3px] focus-visible:ring-inset',
              selected && 'bg-accent/45',
            )}
            onClick={() => onSelect(project.id)}
          >
            <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
              <FolderLock className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm font-medium">
                {project.name}
              </strong>
              <span className="text-muted-foreground mt-1 block truncate text-xs">
                {projectSummary(project)}
              </span>
            </span>
            <ChevronRight
              className={cn(
                'text-muted-foreground size-4 shrink-0 transition-transform',
                selected && 'text-foreground translate-x-0.5',
              )}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}
