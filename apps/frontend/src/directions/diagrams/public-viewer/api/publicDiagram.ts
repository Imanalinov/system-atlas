// Загружает опубликованную диаграмму без приватной auth-сессии.

import { apiRequest } from '@/shared/api/http';
import type { PublicDiagramDetail } from '@/directions/diagrams/core/model/editor';
import { fromPublicDetail } from '@/directions/diagrams/core/model/diagramMapper';

export async function getPublicDiagram(publicId: string) {
  const detail = await apiRequest<PublicDiagramDetail>(
    `/public/diagrams/${encodeURIComponent(publicId)}`,
    {
      skipAuth: true,
    },
  );

  return fromPublicDetail(detail);
}
