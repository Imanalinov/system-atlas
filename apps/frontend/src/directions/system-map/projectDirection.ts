// Подключает SYSTEM_MAP probe к общему frontend-контракту направлений.

import { Map } from 'lucide-react';
import type { ProjectDirectionDefinition } from '@/modules/core/project-directions/projectDirection';
import { getSystemMapProjectCardSummaries } from './api/systemMap';

export const systemMapProjectDirection: ProjectDirectionDefinition = {
  type: 'SYSTEM_MAP',
  typeLabelKey: 'core:projects.type.systemMap',
  icon: Map,

  async openProject(project) {
    return `/system-map/projects/${project.id}`;
  },

  async loadCards(projects) {
    const workspaceId = projects[0]?.workspaceId;
    if (!workspaceId) return {};

    const projectIds = new Set(projects.map((project) => project.id));
    const summaries = await getSystemMapProjectCardSummaries(workspaceId);

    return Object.fromEntries(
      summaries
        .filter((summary) => projectIds.has(summary.projectId))
        .map((summary) => [
          summary.projectId,
          {
            itemCount: summary.itemCount,
          },
        ]),
    );
  },
};
