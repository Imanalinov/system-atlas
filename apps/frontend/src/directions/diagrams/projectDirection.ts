// Подключает DIAGRAM-проекты к общему frontend-контракту направлений.

import { Boxes, Network } from 'lucide-react';
import { mainApi } from '@/modules/core/api';
import type { ProjectDirectionDefinition } from '@/modules/core/project-directions/projectDirection';
import { canCreateDiagram } from '@/shared/types/roles';
import {
  createDiagram,
  getDiagramProjectCardSummaries,
  getDiagrams,
} from './diagram-management/api/diagrams';

export const diagramsProjectDirection: ProjectDirectionDefinition = {
  type: 'DIAGRAM',
  typeLabelKey: 'core:projects.type.diagram',
  icon: Network,
  primary: true,
  createLabelKey: 'core:projects.newDiagram',
  emptyCtaKey: 'core:projects.emptyCta',
  itemCountKey: 'core:projects.diagrams',
  canCreateContent: canCreateDiagram,
  workspaceCommands: [
    {
      id: 'block-presets',
      labelKey: 'core:nav.blockPresets',
      icon: Boxes,
      to: (workspaceId) =>
        `/main/workspaces/${workspaceId}/settings/block-presets`,
      isVisible: canCreateDiagram,
    },
  ],

  async createProject(workspaceId) {
    const project = await mainApi.createProject(workspaceId, {
      type: 'DIAGRAM',
    });
    const diagram = await createDiagram(project.id, {
      name: 'Untitled 1',
    });
    return `/diagrams/editor/${diagram.id}`;
  },

  async openProject(project, { canCreateContent }) {
    const diagrams = await getDiagrams(project.id);
    if (diagrams[0]) {
      return `/diagrams/editor/${diagrams[0].id}`;
    }
    if (canCreateContent) {
      const diagram = await createDiagram(project.id, {
        name: 'Untitled 1',
      });
      return `/diagrams/editor/${diagram.id}`;
    }
    return `/diagrams/projects/${project.id}/empty`;
  },

  async loadCards(projects) {
    const workspaceId = projects[0]?.workspaceId;
    if (!workspaceId) return {};

    const projectIds = new Set(projects.map((project) => project.id));
    const summaries = await getDiagramProjectCardSummaries(workspaceId);

    return Object.fromEntries(
      summaries
        .filter((summary) => projectIds.has(summary.projectId))
        .map((summary) => [
          summary.projectId,
          {
            previewImage: summary.previewImage,
            itemCount: summary.itemCount,
          },
        ]),
    );
  },
};
