// Проверяет object snapping и групповые операции точной компоновки.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import {
  alignNodes,
  distributeNodes,
  equalizeNodeSizes,
  snapNodePosition,
} from './nodeLayout';

const node = (
  id: string,
  x: number,
  y: number,
  width = 100,
  height = 60,
): CanvasFlowNode => ({
  id,
  type: 'diagramNode',
  position: { x, y },
  width,
  height,
  data: { type: 'service', title: id },
});

describe('nodeLayout', () => {
  it('snaps matching centers and returns viewport guides', () => {
    const result = snapNodePosition(
      'moving',
      { x: 203, y: 98 },
      [node('moving', 0, 0), node('target', 200, 100)],
    );

    expect(result.position).toEqual({ x: 200, y: 100 });
    expect(result.guides).toEqual([
      { axis: 'x', position: 200 },
      { axis: 'y', position: 100 },
    ]);
  });

  it('returns absolute guides for children inside a frame', () => {
    const frame: CanvasFlowNode = {
      id: 'frame',
      type: 'frameNode',
      position: { x: 100, y: 100 },
      width: 500,
      height: 300,
      data: { title: 'Frame' },
    };
    const moving = { ...node('moving', 0, 0), parentId: frame.id };
    const target = { ...node('target', 40, 200), parentId: frame.id };
    const result = snapNodePosition(
      moving.id,
      { x: 43, y: 203 },
      [frame, moving, target],
    );

    expect(result.position).toEqual({ x: 40, y: 200 });
    expect(result.guides).toEqual([
      { axis: 'x', position: 140 },
      { axis: 'y', position: 300 },
    ]);
  });

  it('aligns selected nodes by their right edge', () => {
    const result = alignNodes(
      [node('a', 0, 0, 100), node('b', 200, 50, 50)],
      ['a', 'b'],
      'right',
    );

    expect(result.map((item) => item.position.x)).toEqual([150, 200]);
  });

  it('distributes three nodes with equal horizontal gaps', () => {
    const result = distributeNodes(
      [node('a', 0, 0, 50), node('b', 80, 0, 50), node('c', 300, 0, 50)],
      ['a', 'b', 'c'],
      'horizontal',
    );

    expect(result.map((item) => item.position.x)).toEqual([0, 150, 300]);
  });

  it('matches selected widths to the largest node', () => {
    const result = equalizeNodeSizes(
      [node('a', 0, 0, 80), node('b', 100, 0, 140)],
      ['a', 'b'],
      'width',
    );

    expect(result.map((item) => item.width)).toEqual([140, 140]);
  });

  it('does not align nodes from different containers', () => {
    const first = node('a', 0, 0);
    const second = { ...node('b', 200, 0), parentId: 'frame' };
    expect(alignNodes([first, second], ['a', 'b'], 'left')).toEqual([
      first,
      second,
    ]);
  });
});
