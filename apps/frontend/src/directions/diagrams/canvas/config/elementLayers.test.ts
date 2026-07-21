// Проверяет базовый порядок слоёв: frame под связями, контентные ноды над ними.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import {
  CONTENT_NODE_Z_INDEX,
  EDGE_Z_INDEX,
  FRAME_Z_INDEX,
  withElementLayers,
} from './elementLayers';

describe('elementLayers', () => {
  it('places frames below edges and content nodes above edges', () => {
    const nodes: CanvasFlowNode[] = [
      {
        id: 'frame',
        type: 'frameNode',
        position: { x: 0, y: 0 },
        data: { title: 'Frame' },
      },
      {
        id: 'block',
        type: 'diagramNode',
        position: { x: 40, y: 40 },
        data: { type: 'service', title: 'API' },
      },
    ];

    const layered = withElementLayers(nodes);

    expect(layered.find((node) => node.id === 'frame')?.zIndex).toBe(
      FRAME_Z_INDEX,
    );
    expect(layered.find((node) => node.id === 'block')?.zIndex).toBe(
      CONTENT_NODE_Z_INDEX,
    );
    expect(FRAME_Z_INDEX).toBeLessThan(EDGE_Z_INDEX);
    expect(EDGE_Z_INDEX).toBeLessThan(CONTENT_NODE_Z_INDEX);
  });

  it('does not mutate canonical nodes', () => {
    const node: CanvasFlowNode = {
      id: 'frame',
      type: 'frameNode',
      position: { x: 0, y: 0 },
      data: { title: 'Frame' },
    };

    withElementLayers([node]);

    expect(node.zIndex).toBeUndefined();
  });
});
