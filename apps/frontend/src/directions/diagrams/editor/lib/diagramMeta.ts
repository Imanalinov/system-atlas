// Подмодуль diagrams: Собирает мету открытой диаграммы: версию для optimistic lock и состояние публикации.

import type {
  DiagramPublication,
  EditorDiagram,
} from '@/directions/diagrams/core/model/editor';

export type DiagramMeta = Pick<
  EditorDiagram,
  | 'id'
  | 'projectId'
  | 'createdAt'
  | 'updatedAt'
  | 'publicationStatus'
  | 'publicId'
  | 'publishedAt'
  | 'publicShowTitle'
  | 'publicAllowPanZoom'
  | 'viewCount'
  | 'lastViewedAt'
>;

// Единая точка для загрузки и сохранения: пропущенное здесь поле диалог публикации
// показал бы значением по умолчанию.
export const toDiagramMeta = (diagram: DiagramMeta): DiagramMeta => ({
  id: diagram.id,
  projectId: diagram.projectId,
  createdAt: diagram.createdAt,
  updatedAt: diagram.updatedAt,
  publicationStatus: diagram.publicationStatus,
  publicId: diagram.publicId,
  publishedAt: diagram.publishedAt,
  publicShowTitle: diagram.publicShowTitle,
  publicAllowPanZoom: diagram.publicAllowPanZoom,
  viewCount: diagram.viewCount,
  lastViewedAt: diagram.lastViewedAt,
});

// Ответ публикации меняет только её поля: updatedAt остаётся от последнего сохранения.
export const applyPublication = (
  meta: DiagramMeta,
  publication: DiagramPublication,
): DiagramMeta => ({
  ...meta,
  publicationStatus: publication.publicationStatus,
  publicId: publication.publicId,
  publishedAt: publication.publishedAt,
  publicShowTitle: publication.showTitle,
  publicAllowPanZoom: publication.allowPanZoom,
  viewCount: publication.viewCount,
  lastViewedAt: publication.lastViewedAt,
});
