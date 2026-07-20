// Проверяет контейнерное поведение frame: помещение, извлечение и безопасное удаление.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import {
  removeNodesPreservingFrameChildren,
  reparentNodeInFrames,
} from './boardNodes';

const frame: CanvasFlowNode = {
  id: 'frame',
  type: 'frameNode',
  position: { x: 100, y: 100 },
  width: 400,
  height: 300,
  data: { title: 'Merchant', color: 'blue' },
};

const block: CanvasFlowNode = {
  id: 'block',
  type: 'diagramNode',
  position: { x: 150, y: 150 },
  width: 120,
  height: 60,
  data: { type: 'service', title: 'API' },
};

describe('frame containers', () => {
  it('reparents a node into a frame using relative coordinates', () => {
    const result = reparentNodeInFrames([block, frame], block.id);
    const child = result.find((node) => node.id === block.id);

    expect(result[0]?.id).toBe(frame.id);
    expect(child?.parentId).toBe(frame.id);
    expect(child?.position).toEqual({ x: 50, y: 50 });
  });

  it('detaches a child dragged outside while preserving absolute coordinates', () => {
    const child = {
      ...block,
      parentId: frame.id,
      position: { x: 450, y: 20 },
    };
    const result = reparentNodeInFrames([frame, child], child.id);
    const detached = result.find((node) => node.id === child.id);

    expect(detached?.parentId).toBeUndefined();
    expect(detached?.position).toEqual({ x: 550, y: 120 });
  });

  it('keeps frame children when the frame is deleted', () => {
    const child = {
      ...block,
      parentId: frame.id,
      position: { x: 50, y: 40 },
    };
    const result = removeNodesPreservingFrameChildren(
      [frame, child],
      new Set([frame.id]),
    );

    expect(result).toHaveLength(1);
    expect(result[0]?.parentId).toBeUndefined();
    expect(result[0]?.position).toEqual({ x: 150, y: 140 });
  });
});
