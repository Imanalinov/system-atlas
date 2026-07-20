// Проверяет сохранение и восстановление frame-контейнеров через metadata диаграммы.

import { describe, expect, it } from 'vitest';
import { fromDetail, toUpdatePayload } from './diagramMapper';
import type { DiagramDetail } from './editor';

const detail: DiagramDetail = {
  id: 'diagram',
  projectId: 'project',
  name: 'Payment flow',
  publicationStatus: 'DRAFT',
  createdAt: '2026-07-20T00:00:00.000Z',
  updatedAt: '2026-07-20T00:00:00.000Z',
  nodes: [
    {
      id: 'child',
      diagramId: 'diagram',
      type: 'service',
      title: 'Payment API',
      positionX: 40,
      positionY: 60,
      metadata: { parentId: 'frame' },
      createdAt: '2026-07-20T00:00:00.000Z',
      updatedAt: '2026-07-20T00:00:00.000Z',
    },
    {
      id: 'frame',
      diagramId: 'diagram',
      type: 'frame',
      title: 'Provider',
      positionX: 100,
      positionY: 120,
      metadata: {
        kind: 'frame',
        color: 'violet',
        width: 720,
        height: 420,
      },
      createdAt: '2026-07-20T00:00:00.000Z',
      updatedAt: '2026-07-20T00:00:00.000Z',
    },
  ],
  edges: [],
};

describe('diagramMapper frames', () => {
  it('loads the frame before its child and restores parentId', () => {
    const diagram = fromDetail(detail);

    expect(diagram.nodes[0]).toMatchObject({
      id: 'frame',
      type: 'frameNode',
      width: 720,
      height: 420,
      data: { title: 'Provider', color: 'violet' },
    });
    expect(diagram.nodes[1]).toMatchObject({
      id: 'child',
      parentId: 'frame',
      position: { x: 40, y: 60 },
    });
  });

  it('writes frame data and child ownership back to metadata', () => {
    const diagram = fromDetail(detail);
    const payload = toUpdatePayload({ ...diagram, updatedAt: detail.updatedAt });

    expect(payload.nodes.find((node) => node.id === 'frame')?.metadata).toEqual({
      kind: 'frame',
      color: 'violet',
      width: 720,
      height: 420,
    });
    expect(payload.nodes.find((node) => node.id === 'child')?.metadata).toEqual({
      parentId: 'frame',
    });
  });
});
