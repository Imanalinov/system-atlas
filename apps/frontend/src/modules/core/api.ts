// Отвечает за REST-запросы workspace/project/diagram collaboration flow.

import { apiRequest } from '../../shared/api/http';
import type {
  AcceptInvitationResponse,
  CreateDiagramPayload,
  CreateInvitationPayload,
  CreateProjectPayload,
  CreateWorkspacePayload,
  DiagramSummary,
  Project,
  Workspace,
  WorkspaceInvitation,
} from './types';

export const mainApi = {
  createWorkspace: (payload: CreateWorkspacePayload) =>
    apiRequest<Workspace>('/workspaces', {
      method: 'POST',
      body: payload,
    }),

  getWorkspaces: () => apiRequest<Workspace[]>('/workspaces'),

  getWorkspace: (workspaceId: string) => apiRequest<Workspace>(`/workspaces/${workspaceId}`),

  createProject: (workspaceId: string, payload: CreateProjectPayload) =>
    apiRequest<Project>(`/workspaces/${workspaceId}/projects`, {
      method: 'POST',
      body: payload,
    }),

  getProjects: (workspaceId: string) => apiRequest<Project[]>(`/workspaces/${workspaceId}/projects`),

  getProject: (projectId: string) => apiRequest<Project>(`/projects/${projectId}`),

  createDiagram: (projectId: string, payload: CreateDiagramPayload) =>
    apiRequest<DiagramSummary>(`/projects/${projectId}/diagrams`, {
      method: 'POST',
      body: payload,
    }),

  getDiagrams: (projectId: string) => apiRequest<DiagramSummary[]>(`/projects/${projectId}/diagrams`),

  getDiagram: (diagramId: string) => apiRequest<DiagramSummary>(`/diagrams/${diagramId}`),

  createInvitation: (workspaceId: string, payload: CreateInvitationPayload) =>
    apiRequest<WorkspaceInvitation>(`/workspaces/${workspaceId}/invitations`, {
      method: 'POST',
      body: payload,
    }),

  getInvitations: (workspaceId: string) =>
    apiRequest<WorkspaceInvitation[]>(`/workspaces/${workspaceId}/invitations`),

  acceptInvitation: (inviteToken: string) =>
    apiRequest<AcceptInvitationResponse>('/workspace-invitations/accept', {
      method: 'POST',
      body: { inviteToken },
    }),
};
