// Связывает frontend-типы diagrams с запросами и ответами конкретных OpenAPI-эндпоинтов.

import type { paths } from '@/shared/api/generated/openapi';

type ProjectDiagramsPath = paths['/api/v1/projects/{projectId}/diagrams'];
type DiagramPath = paths['/api/v1/diagrams/{diagramId}'];
type PublicationPath = paths['/api/v1/diagrams/{diagramId}/publication'];
type PublicDiagramPath = paths['/api/v1/public/diagrams/{publicId}'];
type WorkspacePublicationsPath =
  paths['/api/v1/workspaces/{workspaceId}/published-diagrams'];
type ProjectCardSummariesPath =
  paths['/api/v1/workspaces/{workspaceId}/diagram-project-card-summaries'];

export type DiagramSummary =
  ProjectDiagramsPath['post']['responses'][201]['content']['application/json'];

export type CreateDiagramPayload =
  ProjectDiagramsPath['post']['requestBody']['content']['application/json'];

export type DiagramDetail =
  DiagramPath['get']['responses'][200]['content']['application/json'];

export type UpdateDiagramPayload =
  DiagramPath['put']['requestBody']['content']['application/json'];

export type RenameDiagramPayload =
  DiagramPath['patch']['requestBody']['content']['application/json'];

export type DiagramPublication =
  PublicationPath['post']['responses'][200]['content']['application/json'];

export type UpdatePublicationSettings =
  PublicationPath['patch']['requestBody']['content']['application/json'];

export type PublicDiagramDetail =
  PublicDiagramPath['get']['responses'][200]['content']['application/json'];

export type PublishedDiagram =
  WorkspacePublicationsPath['get']['responses'][200]['content']['application/json'][number];

export type DiagramProjectCardSummary =
  ProjectCardSummariesPath['get']['responses'][200]['content']['application/json'][number];
