// Проверяет порядок Layers и каскадные visibility/lock для frame-контейнеров.

import { describe, expect, it } from 'vitest';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import {
  reorderEdgeLayers,
  reorderNodeLayers,
  setNodeLayersHidden,
  setNodeLayersLocked,
  sortNodesForLayers,
} from './layerModel';

const node = (
  id: string,
  layerOrder: number,
  parentId?: string,
): CanvasFlowNode => ({
  id,
  type: 'diagramNode',
  position: { x: 0, y: 0 },
  parentId,
  data: { type: 'service', title: id, layerOrder },
});

describe('layerModel', () => {
  it('sorts topmost nodes first and reorders only siblings', () => {
    const nodes = [node('a', 1), node('b', 2), node('child', 3, 'frame')];
    expect(sortNodesForLayers(nodes).map((item) => item.id)).toEqual([
      'child',
      'b',
      'a',
    ]);

    const reordered = reorderNodeLayers(nodes, 'a', 'b', 'before');
    expect(
      sortNodesForLayers(reordered.filter((item) => !item.parentId)).map(
        (item) => item.id,
      ),
    ).toEqual(['a', 'b']);
    expect(reorderNodeLayers(nodes, 'a', 'child')).toBe(nodes);

    const movedAfter = reorderNodeLayers(reordered, 'a', 'b', 'after');
    expect(
      sortNodesForLayers(movedAfter.filter((item) => !item.parentId)).map(
        (item) => item.id,
      ),
    ).toEqual(['b', 'a']);
  });

  it('reorders connections independently', () => {
    const edges: CanvasFlowEdge[] = [
      {
        id: 'a',
        type: 'labeled',
        source: '1',
        target: '2',
        data: { layerOrder: 1 },
      },
      {
        id: 'b',
        type: 'labeled',
        source: '2',
        target: '3',
        data: { layerOrder: 2 },
      },
    ];
    const reordered = reorderEdgeLayers(edges, 'a', 'b', 'before');
    expect(reordered.find((edge) => edge.id === 'a')?.data?.layerOrder).toBe(2);
  });

  it('applies hidden and locked state to frame descendants', () => {
    const frame: CanvasFlowNode = {
      id: 'frame',
      type: 'frameNode',
      position: { x: 0, y: 0 },
      data: { title: 'Frame' },
    };
    const nodes = [frame, node('child', 1, 'frame'), node('outside', 2)];

    const hidden = setNodeLayersHidden(nodes, 'frame', true);
    expect(hidden.filter((item) => item.hidden).map((item) => item.id)).toEqual([
      'frame',
      'child',
    ]);

    const locked = setNodeLayersLocked(nodes, 'frame', true);
    expect(locked.find((item) => item.id === 'child')).toMatchObject({
      draggable: false,
      connectable: false,
      data: { locked: true },
    });
  });
});
