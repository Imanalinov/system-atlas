// Описывает frontend-контракт продуктового направления поверх общего Project.

import type { LucideIcon } from 'lucide-react';
import type { WorkspaceRole } from '@/shared/types/roles';
import type { Project, ProjectType } from '../types';

export type ProjectCardData = {
  previewImage?: string | null;
  itemCount?: number;
};

export type ProjectCardDataByProjectId = Record<string, ProjectCardData>;

export type OpenProjectOptions = {
  canCreateContent: boolean;
};

export type ProjectDirectionWorkspaceCommand = {
  id: string;
  labelKey: string;
  icon: LucideIcon;
  to: (workspaceId: string) => string;
  isVisible?: (role?: WorkspaceRole) => boolean;
};

export type ProjectDirectionDefinition = {
  type: ProjectType;
  typeLabelKey: string;
  icon: LucideIcon;
  primary?: boolean;
  createLabelKey?: string;
  emptyCtaKey?: string;
  itemCountKey?: string;
  canCreateContent?: (role?: WorkspaceRole) => boolean;
  workspaceCommands?: readonly ProjectDirectionWorkspaceCommand[];
  createProject?: (workspaceId: string) => Promise<string>;
  openProject?: (
    project: Project,
    options: OpenProjectOptions,
  ) => Promise<string>;
  loadCards?: (
    projects: readonly Project[],
  ) => Promise<ProjectCardDataByProjectId>;
};

export type ProjectDirectionRegistry = {
  definitions: readonly ProjectDirectionDefinition[];
  primary: ProjectDirectionDefinition;
  resolve: (type?: ProjectType) => ProjectDirectionDefinition | undefined;
};

export const createProjectDirectionRegistry = (
  definitions: readonly ProjectDirectionDefinition[],
): ProjectDirectionRegistry => {
  const byType = new Map<ProjectType, ProjectDirectionDefinition>();

  for (const definition of definitions) {
    if (byType.has(definition.type)) {
      throw new Error(`Duplicate project direction: ${definition.type}`);
    }
    byType.set(definition.type, definition);
  }

  const primaryDefinitions = definitions.filter(
    (definition) => definition.primary,
  );
  if (primaryDefinitions.length !== 1) {
    throw new Error('Exactly one primary project direction is required');
  }

  const primary = primaryDefinitions[0];

  return {
    definitions,
    primary,
    // Старые backend-ответы без type относятся к текущему primary direction.
    resolve: (type) => (type ? byType.get(type) : primary),
  };
};

// Группирует проекты по направлению: один batch-запрос на direction вместо запроса на карточку.
export const loadProjectCards = async (
  registry: ProjectDirectionRegistry,
  projects: readonly Project[],
): Promise<ProjectCardDataByProjectId> => {
  const projectsByDirection = new Map<
    ProjectDirectionDefinition,
    Project[]
  >();

  for (const project of projects) {
    const direction = registry.resolve(project.type);
    if (!direction?.loadCards) continue;

    const directionProjects = projectsByDirection.get(direction) ?? [];
    directionProjects.push(project);
    projectsByDirection.set(direction, directionProjects);
  }

  const batches = await Promise.all(
    [...projectsByDirection].map(async ([direction, directionProjects]) => {
      const loadCards = direction.loadCards;
      if (!loadCards) return {};

      try {
        return await loadCards(directionProjects);
      } catch {
        return {};
      }
    }),
  );

  return Object.assign({}, ...batches);
};
