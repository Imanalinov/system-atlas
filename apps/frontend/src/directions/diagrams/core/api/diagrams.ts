// Выполняет приватные REST-запросы загрузки и сохранения канонической диаграммы.

import { apiRequest } from '@/shared/api/http';
import type { DiagramDetail, EditorDiagram } from '../model/editor';
import { fromDetail, toUpdatePayload } from '../model/diagramMapper';

const LEGACY_STORAGE_PREFIX = 'system-atlas:diagram:';

// Удаляет чувствительные локальные копии, оставшиеся от прежнего offline-fallback.
if (typeof localStorage !== 'undefined') {
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(LEGACY_STORAGE_PREFIX)) {
      localStorage.removeItem(key);
    }
  }
}

export async function getDiagram(id: string): Promise<EditorDiagram> {
  const detail = await apiRequest<DiagramDetail>(`/diagrams/${id}`);
  return fromDetail(detail);
}

export async function saveDiagram(
  diagram: EditorDiagram & { id: string; updatedAt: string },
): Promise<EditorDiagram> {
  const detail = await apiRequest<DiagramDetail>(`/diagrams/${diagram.id}`, {
    method: 'PUT',
    body: toUpdatePayload(diagram),
  });
  return fromDetail(detail);
}
