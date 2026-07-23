// Проверяет object snapping и групповые операции точной компоновки.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import {
  alignNodes,
  arrangeFlowNodes,
  distributeNodes,
  equalizeNodeSizes,
  snapNodePosition,
} from './nodeLayout';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';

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

const edge = (id: string, source: string, target: string): CanvasFlowEdge => ({
  id,
  type: 'labeled',
  source,
  target,
  data: {},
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
      { axis: 'x', position: 250 },
      { axis: 'y', position: 130 },
    ]);
  });

  it('keeps half-pixel coordinates when odd-sized nodes align by center', () => {
    const result = snapNodePosition(
      'moving',
      { x: 192, y: 96 },
      [
        node('moving', 0, 0, 101, 61),
        node('target', 200, 100, 100, 60),
      ],
    );

    expect(result.position).toEqual({ x: 199.5, y: 99.5 });
    expect(result.guides).toEqual([
      { axis: 'x', position: 250 },
      { axis: 'y', position: 130 },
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
      { axis: 'x', position: 190 },
      { axis: 'y', position: 330 },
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

  it('arranges a branching flow in left-to-right layers', () => {
    const result = arrangeFlowNodes(
      [
        node('source', 20, 100),
        node('success', 400, 0),
        node('failure', 350, 250),
      ],
      [
        edge('e1', 'source', 'success'),
        edge('e2', 'source', 'failure'),
      ],
      ['source', 'success', 'failure'],
    );
    const source = result.find((item) => item.id === 'source')!;
    const success = result.find((item) => item.id === 'success')!;
    const failure = result.find((item) => item.id === 'failure')!;

    expect(success.position.x).toBeGreaterThan(source.position.x);
    expect(failure.position.x).toBe(success.position.x);
    expect(failure.position.y).toBeGreaterThan(success.position.y);
  });

  it('arranges an unconnected selection into a horizontal row', () => {
    const result = arrangeFlowNodes(
      [node('a', 0, 0), node('b', 20, 200)],
      [],
      ['a', 'b'],
    );

    expect(result[1]?.position.x).toBeGreaterThan(result[0]?.position.x ?? 0);
    expect(result[1]?.position.y).toBe(result[0]?.position.y);
  });
});
