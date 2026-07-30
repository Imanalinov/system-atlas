// Проверяет базовый порядок слоёв: frame под связями, контентные ноды над ними.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import {
  CONTENT_NODE_Z_INDEX,
  DIAGRAM_CANVAS_LAYER_STYLE,
  EDGE_OVERLAY_Z_INDEX,
  EDGE_Z_INDEX,
  FRAME_Z_INDEX,
  withEdgeLayers,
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
      CONTENT_NODE_Z_INDEX + 1,
    );
    expect(FRAME_Z_INDEX).toBeLessThan(EDGE_Z_INDEX);
    expect(EDGE_Z_INDEX).toBeLessThan(EDGE_OVERLAY_Z_INDEX);
    expect(EDGE_Z_INDEX).toBeLessThan(CONTENT_NODE_Z_INDEX);
    expect(CONTENT_NODE_Z_INDEX).toBeLessThan(EDGE_OVERLAY_Z_INDEX);
    expect(EDGE_OVERLAY_Z_INDEX).toBeGreaterThan(
      EDGE_Z_INDEX + CONTENT_NODE_Z_INDEX,
    );
    expect(DIAGRAM_CANVAS_LAYER_STYLE).toEqual({
      '--atlas-edge-overlay-z-index': EDGE_OVERLAY_Z_INDEX,
    });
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

  it('keeps edge order and hides connections attached to hidden nodes', () => {
    const nodes: CanvasFlowNode[] = [
      {
        id: 'source',
        type: 'diagramNode',
        position: { x: 0, y: 0 },
        hidden: true,
        data: { type: 'service', title: 'Source' },
      },
      {
        id: 'target',
        type: 'diagramNode',
        position: { x: 200, y: 0 },
        data: { type: 'service', title: 'Target' },
      },
    ];
    const edges = withEdgeLayers(
      [
        {
          id: 'edge',
          type: 'labeled',
          source: 'source',
          target: 'target',
          data: { layerOrder: 7 },
        },
      ],
      nodes,
    );

    expect(edges[0]).toMatchObject({
      hidden: true,
      zIndex: EDGE_Z_INDEX + 7,
    });
  });
});
