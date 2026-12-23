// Проверяет, что мета диаграммы хранит настройки публикации и не откатывает версию контента.

import { describe, expect, it } from 'vitest';
import {
  applyPublication,
  toDiagramMeta,
  type DiagramMeta,
} from './diagramMeta';

const meta: DiagramMeta = {
  id: 'diagram',
  projectId: 'project',
  createdAt: '2026-07-25T10:00:00.000Z',
  updatedAt: '2026-07-25T12:00:00.000Z',
  publicationStatus: 'PUBLISHED',
  publicId: 'public',
  publishedAt: '2026-07-25T11:00:00.000Z',
  publicShowTitle: false,
  publicAllowPanZoom: false,
  viewCount: 7,
  lastViewedAt: '2026-07-25T11:30:00.000Z',
};

describe('diagramMeta', () => {
  it('keeps publication settings and statistics of a loaded or saved diagram', () => {
    expect(toDiagramMeta(meta)).toEqual(meta);
  });

  it('applies a publication without touching the content version', () => {
    const next = applyPublication(meta, {
      publicationStatus: 'DRAFT',
      publicId: null,
      publishedAt: null,
      showTitle: true,
      allowPanZoom: true,
      viewCount: 8,
      lastViewedAt: null,
    });

    expect(next).toMatchObject({
      id: 'diagram',
      updatedAt: meta.updatedAt,
      publicationStatus: 'DRAFT',
      publicId: null,
      publicShowTitle: true,
      publicAllowPanZoom: true,
      viewCount: 8,
    });
  });
});
