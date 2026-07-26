// Собирает definitions всех project-направлений в единой frontend composition point.

import { Boxes, Map, Server, Sparkles } from 'lucide-react';
import { diagramsProjectDirection } from '@/directions/diagrams/projectDirection';
import {
  createProjectDirectionRegistry,
  type ProjectDirectionDefinition,
} from '@/modules/core/project-directions/projectDirection';

const futureProjectDirections: ProjectDirectionDefinition[] = [
  {
    type: 'SYSTEM_MAP',
    typeLabelKey: 'core:projects.type.systemMap',
    icon: Map,
  },
  {
    type: 'INFRASTRUCTURE',
    typeLabelKey: 'core:projects.type.infrastructure',
    icon: Server,
  },
  {
    type: 'ENTITY_DETAILS',
    typeLabelKey: 'core:projects.type.entityDetails',
    icon: Boxes,
  },
  {
    type: 'AI_ASSISTANT',
    typeLabelKey: 'core:projects.type.aiAssistant',
    icon: Sparkles,
  },
];

export const projectDirections = createProjectDirectionRegistry([
  diagramsProjectDirection,
  ...futureProjectDirections,
]);
