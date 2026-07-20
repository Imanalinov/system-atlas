// Подмодуль diagrams: Проверяет позиционирование новых блоков относительно текущего viewport.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import { getBlockPositionNearViewportCenter } from './blockPlacement';

const blockNode = (x: number, y: number): CanvasFlowNode => ({
  id: `${x}:${y}`,
  type: 'diagramNode',
  position: { x, y },
  data: {
    type: 'service',
    title: 'Service',
  },
});

describe('getBlockPositionNearViewportCenter', () => {
  it('центрирует новый блок относительно текущей видимой области', () => {
    expect(
      getBlockPositionNearViewportCenter({ x: 500, y: 300 }, [], 1),
    ).toEqual({
      x: 420,
      y: 274,
    });
  });

  it('смещает следующие блоки, если позиция уже занята', () => {
    const firstPosition = { x: 420, y: 274 };
    const secondPosition = { x: 444, y: 292 };

    expect(
      getBlockPositionNearViewportCenter(
        { x: 500, y: 300 },
        [
          blockNode(firstPosition.x, firstPosition.y),
          blockNode(secondPosition.x, secondPosition.y),
        ],
        1,
      ),
    ).toEqual({ x: 468, y: 310 });
  });

  it('сохраняет экранное каскадное смещение при изменении масштаба', () => {
    expect(
      getBlockPositionNearViewportCenter(
        { x: 500, y: 300 },
        [blockNode(420, 274)],
        2,
      ),
    ).toEqual({ x: 432, y: 283 });
  });
});
