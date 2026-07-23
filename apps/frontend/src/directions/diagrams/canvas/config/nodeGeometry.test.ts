// Проверяет числовое редактирование координат и ограничения размеров canvas-элементов.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import { patchNodeGeometry } from './nodeGeometry';

const block: CanvasFlowNode = {
  id: 'block',
  type: 'diagramNode',
  position: { x: 10, y: 20 },
  width: 200,
  height: 80,
  data: { type: 'service', title: 'Block' },
};

describe('nodeGeometry', () => {
  it('updates precise coordinates and dimensions', () => {
    expect(
      patchNodeGeometry(block, {
        x: 10.5,
        y: -24,
        width: 240,
        height: 96,
      }),
    ).toMatchObject({
      position: { x: 10.5, y: -24 },
      width: 240,
      height: 96,
    });
  });

  it('clamps block dimensions to resizer minimums', () => {
    expect(patchNodeGeometry(block, { width: 20, height: 10 })).toMatchObject({
      width: 160,
      height: 52,
    });
  });

  it('only changes coordinates for auto-sized text', () => {
    const text: CanvasFlowNode = {
      id: 'text',
      type: 'textNode',
      position: { x: 0, y: 0 },
      data: { text: 'Text' },
    };

    expect(
      patchNodeGeometry(text, { x: 12, y: 18, width: 400, height: 300 }),
    ).toEqual({
      ...text,
      position: { x: 12, y: 18 },
    });
  });
});
