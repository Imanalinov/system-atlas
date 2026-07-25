// Проверяет границы навигации canvas для пустых, обычных и вложенных нод.

import type { Node } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import {
  getViewportExtent,
  VIEWPORT_EXTENT_PADDING,
} from './viewportExtent';

describe('getViewportExtent', () => {
  it('keeps an empty canvas within a finite area around the origin', () => {
    expect(getViewportExtent([])).toEqual([
      [-VIEWPORT_EXTENT_PADDING, -VIEWPORT_EXTENT_PADDING],
      [VIEWPORT_EXTENT_PADDING, VIEWPORT_EXTENT_PADDING],
    ]);
  });

  it('adds navigation padding around all nodes', () => {
    const nodes: Node[] = [
      {
        id: 'left',
        data: {},
        position: { x: -100, y: 50 },
        width: 200,
        height: 80,
      },
      {
        id: 'right',
        data: {},
        position: { x: 500, y: 300 },
        measured: { width: 160, height: 60 },
      },
    ];

    expect(getViewportExtent(nodes, 400)).toEqual([
      [-500, -350],
      [1_060, 760],
    ]);
  });

  it('uses absolute bounds for nodes nested inside frames', () => {
    const nodes: Node[] = [
      {
        id: 'frame',
        data: {},
        position: { x: 1_000, y: 500 },
        width: 600,
        height: 400,
      },
      {
        id: 'child',
        parentId: 'frame',
        data: {},
        position: { x: 500, y: 350 },
        width: 200,
        height: 100,
      },
    ];

    expect(getViewportExtent(nodes, 100)).toEqual([
      [900, 400],
      [1_800, 1_050],
    ]);
  });

  it('accounts for a node origin when calculating visual bounds', () => {
    const nodes: Node[] = [
      {
        id: 'centered',
        data: {},
        position: { x: 100, y: 100 },
        origin: [0.5, 0.5],
        width: 80,
        height: 40,
      },
    ];

    expect(getViewportExtent(nodes, 20)).toEqual([
      [40, 60],
      [160, 140],
    ]);
  });
});
