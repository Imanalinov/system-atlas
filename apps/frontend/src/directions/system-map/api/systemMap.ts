// Выполняет REST-запросы минимального system-map probe.

import { apiRequest } from '@/shared/api/http';
import type {
  SystemMapProject,
  SystemMapProjectCardSummary,
} from './contracts';

export const getSystemMapProject = (projectId: string) =>
  apiRequest<SystemMapProject>(`/system-map/projects/${projectId}`);

export const getSystemMapProjectCardSummaries = (workspaceId: string) =>
  apiRequest<SystemMapProjectCardSummary[]>(
    `/workspaces/${workspaceId}/system-map-project-card-summaries`,
  );
