// Отвечает за REST-запросы editor модуля.

import { apiRequest } from '../../../shared/api/http';
import { mainApi } from '../../../modules/core/api';
import type { DiagramDetail } from '../types/editor';

export const editorApi = {
  getDiagram: (diagramId: string) => apiRequest<DiagramDetail>(`/diagrams/${diagramId}`),
  getProject: mainApi.getProject,
  getWorkspace: mainApi.getWorkspace,
};
