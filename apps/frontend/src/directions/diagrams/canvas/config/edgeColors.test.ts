// Подмодуль diagrams: Тесты производного слоя цветов связи: покраска маркеров не должна ломать дефолтную стрелку.

import { MarkerType } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';
import { EDGE_COLORS, withEdgeMarkerColors } from './edgeColors';

const baseEdge: CanvasFlowEdge = {
  id: 'edge-1',
  type: 'labeled',
  source: 'a',
  target: 'b',
  markerEnd: { type: MarkerType.ArrowClosed },
};

describe('withEdgeMarkerColors', () => {
  it('без цвета в data не добавляет ключ color (undefined затирал бы дефолтный цвет маркера)', () => {
    const themed = withEdgeMarkerColors(baseEdge, 'light');
    expect(themed.markerEnd).toEqual({ type: MarkerType.ArrowClosed });
    expect(Object.keys(themed.markerEnd as object)).not.toContain('color');
  });

  it('с цветом из палитры подкрашивает маркер конкретным цветом темы', () => {
    const themed = withEdgeMarkerColors(
      { ...baseEdge, data: { color: 'blue' } },
      'dark',
    );
    expect(themed.markerEnd).toEqual({
      type: MarkerType.ArrowClosed,
      color: EDGE_COLORS.blue.dark,
    });
  });

  it('снятие цвета убирает ранее подкрашенный color из маркера', () => {
    const colorized = withEdgeMarkerColors(
      { ...baseEdge, data: { color: 'red' } },
      'light',
    );
    const reset = withEdgeMarkerColors({ ...colorized, data: {} }, 'light');
    expect(reset.markerEnd).toEqual({ type: MarkerType.ArrowClosed });
  });

  it('маркер-строку (url) не трогает', () => {
    const themed = withEdgeMarkerColors(
      { ...baseEdge, markerEnd: 'url(#custom)', data: { color: 'blue' } },
      'light',
    );
    expect(themed.markerEnd).toBe('url(#custom)');
  });
});
