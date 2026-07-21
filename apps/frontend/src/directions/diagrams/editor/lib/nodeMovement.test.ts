// Проверяет keyboard-nudge одиночных, групповых и parent/child выделений.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import { movableSelectedNodeIds, nudgeNodes } from './nodeMovement';

const block = (
  id: string,
  x: number,
  y: number,
  parentId?: string,
): CanvasFlowNode => ({
  id,
  type: 'diagramNode',
  position: { x, y },
  ...(parentId ? { parentId } : {}),
  data: { type: 'service', title: id },
});

describe('nodeMovement', () => {
  it('moves independent selected nodes by the same delta', () => {
    const result = nudgeNodes(
      [block('a', 0, 0), block('b', 20, 30)],
      ['a', 'b'],
      { x: 16, y: -1 },
    );

    expect(result.map((node) => node.position)).toEqual([
      { x: 16, y: -1 },
      { x: 36, y: 29 },
    ]);
  });

  it('moves only the selected frame when its child is selected too', () => {
    const frame: CanvasFlowNode = {
      id: 'frame',
      type: 'frameNode',
      position: { x: 100, y: 100 },
      data: { title: 'Frame' },
    };
    const child = block('child', 40, 50, frame.id);

    expect(movableSelectedNodeIds([frame, child], ['frame', 'child'])).toEqual([
      'frame',
    ]);
    const result = nudgeNodes(
      [frame, child],
      ['frame', 'child'],
      { x: 1, y: 0 },
    );
    expect(result[0]?.position).toEqual({ x: 101, y: 100 });
    expect(result[1]?.position).toEqual({ x: 40, y: 50 });
  });

  it('is a no-op without selected nodes', () => {
    const nodes = [block('a', 0, 0)];
    expect(nudgeNodes(nodes, [], { x: 1, y: 0 })).toBe(nodes);
  });
});
