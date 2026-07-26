// Связывает frontend system-map probe с его OpenAPI path contracts.

import type { paths } from '@/shared/api/generated/openapi';

type SystemMapProjectPath =
  paths['/api/v1/system-map/projects/{projectId}'];
type SystemMapProjectCardSummariesPath =
  paths['/api/v1/workspaces/{workspaceId}/system-map-project-card-summaries'];

export type SystemMapProject =
  SystemMapProjectPath['get']['responses'][200]['content']['application/json'];

export type SystemMapProjectCardSummary =
  SystemMapProjectCardSummariesPath['get']['responses'][200]['content']['application/json'][number];
