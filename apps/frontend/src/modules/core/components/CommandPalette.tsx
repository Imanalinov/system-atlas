// Отвечает за командную палитру (⌘K): быстрый переход по workspace, проектам, настройкам и создание диаграммы.

import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  FolderKanban,
  Layers,
  Plus,
  Search,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { canCreateProject, canManageInvitations } from '@/shared/types/roles';
import { cn } from '@/shared/lib/utils';
import { mainApi } from '../api';
import type { Project, Workspace } from '../types';
import { useProjectDirections } from '../project-directions/projectDirectionsContext';
import type { ProjectDirectionDefinition } from '../project-directions/projectDirection';

type CommandItem = {
  id: string;
  label: string;
  group: string;
  icon: LucideIcon;
  run: () => void;
};

type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaces: Workspace[];
  selectedWorkspace?: Workspace;
};

export function CommandPalette({
  open,
  onOpenChange,
  workspaces,
  selectedWorkspace,
}: CommandPaletteProps) {
  const { t } = useTranslation('core');
  const navigate = useNavigate();
  const projectDirections = useProjectDirections();
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  // Догружаем проекты выбранного workspace при открытии палитры (не блокируя список команд).
  useEffect(() => {
    if (!open || !selectedWorkspace) return;
    let active = true;
    mainApi
      .getProjects(selectedWorkspace.id)
      .then((data) => {
        if (active) setProjects(data);
      })
      .catch(() => {
        if (active) setProjects([]);
      });
    return () => {
      active = false;
    };
  }, [open, selectedWorkspace]);

  // Сбрасываем строку поиска при каждом открытии.
  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const close = () => onOpenChange(false);

  const openProject = async (project: Project) => {
    const direction = projectDirections.resolve(project.type);
    if (!direction?.openProject) return;

    close();
    try {
      navigate(
        await direction.openProject(project, {
          canCreateContent:
            direction.canCreateContent?.(selectedWorkspace?.role) ?? false,
        }),
      );
    } catch {
      // Игнорируем: ошибку покажет целевой экран при повторной загрузке.
    }
  };

  const createProject = async (direction: ProjectDirectionDefinition) => {
    if (!selectedWorkspace || !direction.createProject) return;
    close();
    try {
      navigate(await direction.createProject(selectedWorkspace.id));
    } catch {
      // Игнорируем: повторную попытку пользователь сделает с главной.
    }
  };

  const items = useMemo<CommandItem[]>(() => {
    const result: CommandItem[] = [];
    const role = selectedWorkspace?.role;

    if (selectedWorkspace) {
      if (canCreateProject(role)) {
        for (const direction of projectDirections.definitions) {
          if (!direction.createProject || !direction.createLabelKey) continue;
          result.push({
            id: `action-new-${direction.type.toLowerCase()}`,
            label: t(direction.createLabelKey as never) as string,
            group: t('palette.group.actions'),
            icon: Plus,
            run: () => createProject(direction),
          });
        }
      }

      result.push({
        id: 'nav-projects',
        label: t('nav.projects'),
        group: t('palette.group.navigate'),
        icon: FolderKanban,
        run: () => {
          close();
          navigate(`/main/workspaces/${selectedWorkspace.id}/projects`);
        },
      });
      for (const direction of projectDirections.definitions) {
        for (const command of direction.workspaceCommands ?? []) {
          if (command.isVisible && !command.isVisible(role)) continue;
          result.push({
            id: `direction-${direction.type.toLowerCase()}-${command.id}`,
            label: t(command.labelKey as never) as string,
            group: t('palette.group.navigate'),
            icon: command.icon,
            run: () => {
              close();
              navigate(command.to(selectedWorkspace.id));
            },
          });
        }
      }
      if (canManageInvitations(role)) {
        result.push({
          id: 'nav-members',
          label: t('nav.members'),
          group: t('palette.group.navigate'),
          icon: Users,
          run: () => {
            close();
            navigate(
              `/main/workspaces/${selectedWorkspace.id}/settings/members`,
            );
          },
        });
      }
    }

    for (const project of projects) {
      const direction = projectDirections.resolve(project.type);
      if (!direction?.openProject) continue;
      result.push({
        id: `project-${project.id}`,
        label: project.name,
        group: t('palette.group.projects'),
        icon: direction.icon,
        run: () => openProject(project),
      });
    }

    for (const workspace of workspaces) {
      if (workspace.id === selectedWorkspace?.id) continue;
      result.push({
        id: `workspace-${workspace.id}`,
        label: workspace.name,
        group: t('palette.group.switchWorkspace'),
        icon: Layers,
        run: () => {
          close();
          navigate(`/main/workspaces/${workspace.id}/projects`);
        },
      });
    }

    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, projectDirections, workspaces, selectedWorkspace, t]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, filtered.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      filtered[activeIndex]?.run();
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-foreground/35 backdrop-blur-sm" />
        <DialogPrimitive.Content
          onKeyDown={handleKeyDown}
          className="bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[18%] left-1/2 z-50 w-full max-w-lg -translate-x-1/2 overflow-hidden rounded-lg border shadow-lg"
        >
          <DialogPrimitive.Title className="sr-only">
            {t('palette.title')}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {t('palette.description')}
          </DialogPrimitive.Description>

          <div className="flex items-center gap-2 border-b px-3">
            <Search className="text-muted-foreground size-4 shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('palette.placeholder')}
              className="placeholder:text-muted-foreground h-11 w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div ref={listRef} className="max-h-80 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <p className="text-muted-foreground px-2 py-6 text-center text-sm">
                {t('palette.noResults')}
              </p>
            ) : (
              filtered.map((item, index) => {
                const Icon = item.icon;
                const isActive = index === activeIndex;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.run}
                    onMouseMove={() => setActiveIndex(index)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                      isActive
                        ? 'bg-accent text-accent-foreground'
                        : 'text-foreground',
                    )}
                  >
                    <Icon className="text-muted-foreground size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">
                      {item.label}
                    </span>
                    <span className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                      {item.group}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
