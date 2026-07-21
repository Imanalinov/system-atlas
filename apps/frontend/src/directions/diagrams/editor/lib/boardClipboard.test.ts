// Проверяет clipboard доски: frames, внутренние связи, remap id и абсолютные waypoints.

import { describe, expect, it } from 'vitest';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import {
  createBoardClipboard,
  instantiateBoardClipboard,
} from './boardClipboard';

const frame: CanvasFlowNode = {
  id: 'frame',
  type: 'frameNode',
  position: { x: 100, y: 100 },
  width: 500,
  height: 300,
  data: { title: 'Provider', layout: 'free' },
};
const child = (id: string, x: number): CanvasFlowNode => ({
  id,
  type: 'diagramNode',
  parentId: frame.id,
  position: { x, y: 60 },
  data: { type: 'service', title: id },
});
const connection: CanvasFlowEdge = {
  id: 'edge',
  type: 'labeled',
  source: 'a',
  target: 'b',
  data: { waypoints: [{ x: 240, y: 180 }] },
};

describe('boardClipboard', () => {
  it('includes frame descendants and internal edges', () => {
    const clipboard = createBoardClipboard(
      [frame, child('a', 40), child('b', 240)],
      [connection],
      [frame.id],
    );

    expect(clipboard?.nodes.map((node) => node.id)).toEqual([
      'frame',
      'a',
      'b',
    ]);
    expect(clipboard?.edges.map((edge) => edge.id)).toEqual(['edge']);
  });

  it('detaches a copied child when its frame is not copied', () => {
    const clipboard = createBoardClipboard(
      [frame, child('a', 40)],
      [],
      ['a'],
    );

    expect(clipboard?.nodes[0]).toMatchObject({
      position: { x: 140, y: 160 },
    });
    expect(clipboard?.nodes[0]?.parentId).toBeUndefined();
  });

  it('remaps ids, keeps relative children and translates waypoints', () => {
    const clipboard = createBoardClipboard(
      [frame, child('a', 40), child('b', 240)],
      [connection],
      [frame.id],
    )!;
    let nextId = 0;
    const pasted = instantiateBoardClipboard(
      clipboard,
      { x: 32, y: 48 },
      () => `new-${nextId++}`,
    );

    expect(pasted.nodes[0]).toMatchObject({
      id: 'new-0',
      position: { x: 132, y: 148 },
    });
    expect(pasted.nodes[1]).toMatchObject({
      id: 'new-1',
      parentId: 'new-0',
      position: { x: 40, y: 60 },
    });
    expect(pasted.edges[0]).toMatchObject({
      id: 'new-3',
      source: 'new-1',
      target: 'new-2',
      data: { waypoints: [{ x: 272, y: 228 }] },
    });
  });
});
