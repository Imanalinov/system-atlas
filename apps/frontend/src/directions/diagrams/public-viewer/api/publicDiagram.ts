// Загружает опубликованную диаграмму без приватной auth-сессии.

import { apiRequest } from '@/shared/api/http';
import type { PublicDiagramDetail } from '@/directions/diagrams/core/model/editor';
import { fromPublicDetail } from '@/directions/diagrams/core/model/diagramMapper';

export async function getPublicDiagram(publicId: string, preview = false) {
  const detail = await apiRequest<PublicDiagramDetail>(
    `/public/diagrams/${encodeURIComponent(publicId)}${preview ? '?preview=1' : ''}`,
    {
      skipAuth: true,
    },
  );

  return fromPublicDetail(detail);
}
