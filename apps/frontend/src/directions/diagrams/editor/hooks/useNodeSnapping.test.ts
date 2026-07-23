// Проверяет сохранение точной object-snapped позиции на финальном событии drag.

import { describe, expect, it } from 'vitest';
import type { NodeChange } from '@xyflow/react';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import { preserveSnappedDragEnd } from './useNodeSnapping';

describe('preserveSnappedDragEnd', () => {
  it('replaces the grid-rounded drag-end position with the precise snap', () => {
    const changes: NodeChange<CanvasFlowNode>[] = [
      {
        id: 'node',
        type: 'position',
        position: { x: 192, y: 96 },
        dragging: false,
      },
    ];

    expect(
      preserveSnappedDragEnd(changes, {
        id: 'node',
        position: { x: 199.5, y: 99.5 },
      }),
    ).toEqual([
      {
        id: 'node',
        type: 'position',
        position: { x: 199.5, y: 99.5 },
        dragging: false,
      },
    ]);
  });
});
