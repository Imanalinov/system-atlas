// Отвечает за визуальные метаданные типов проектов: иконку и человекочитаемую подпись.

import {
  Boxes,
  Map,
  Network,
  Server,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { ProjectType } from './types';

type ProjectTypeMeta = {
  label: string;
  icon: LucideIcon;
};

const PROJECT_TYPE_META: Record<ProjectType, ProjectTypeMeta> = {
  DIAGRAM: {
    label: 'Diagram',
    icon: Network,
  },
  SYSTEM_MAP: {
    label: 'System map',
    icon: Map,
  },
  INFRASTRUCTURE: {
    label: 'Infrastructure',
    icon: Server,
  },
  ENTITY_DETAILS: {
    label: 'Entity details',
    icon: Boxes,
  },
  AI_ASSISTANT: {
    label: 'AI assistant',
    icon: Sparkles,
  },
};

// Неизвестный или отсутствующий тип трактуем как DIAGRAM (тип по умолчанию в backend).
export const getProjectTypeMeta = (type?: ProjectType): ProjectTypeMeta =>
  (type && PROJECT_TYPE_META[type]) || PROJECT_TYPE_META.DIAGRAM;
