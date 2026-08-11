// Подмодуль diagrams: Проверяет вставку pattern: UUID, центрирование, waypoints и ссылки Flow-развилки.
import { describe, expect, it } from 'vitest';
import { instantiateDiagramPattern } from './patterns';
import type { DiagramPattern } from '@/directions/diagrams/patterns/model/types';

const pattern: DiagramPattern = {
  key: 'test',
  name: 'Test pattern',
  version: 1,
  description: 'Test',
  nodes: [
    {
      key: 'a',
      presetId: '0b000000-0000-7000-8000-000000000001',
      type: 'service',
      title: 'A',
      positionX: 0,
      positionY: 0,
    },
    {
      key: 'b',
      presetId: '0b000000-0000-7000-8000-000000000002',
      type: 'service',
      title: 'B',
      positionX: 100,
      positionY: 100,
    },
  ],
  edges: [
    {
      key: 'request',
      source: 'a',
      target: 'b',
      label: 'calls',
      metadata: {
        waypoints: [{ x: 10, y: 20 }],
        flowOrder: 1,
        flowQuestion: 'Use an optional step?',
        flowBranches: [
          { id: 'yes', label: 'Yes', targetEdgeId: 'optional' },
          { id: 'no', label: 'No', targetEdgeId: 'continue' },
        ],
      },
    },
    {
      key: 'optional',
      source: 'b',
      target: 'a',
      label: 'optional',
      metadata: { flowOrder: 2 },
    },
    {
      key: 'continue',
      source: 'a',
      target: 'b',
      label: 'continue',
      metadata: { flowOrder: 3 },
    },
  ],
};

describe('instantiateDiagramPattern', () => {
  it('centers an independent selected group and translates its waypoints', () => {
    const instance = instantiateDiagramPattern(pattern, { x: 500, y: 400 });

    expect(instance.nodes.map((node) => node.position)).toEqual([
      { x: 450, y: 350 },
      { x: 550, y: 450 },
    ]);
    expect(instance.nodes.every((node) => node.selected)).toBe(true);
    expect(new Set(instance.nodes.map((node) => node.id)).size).toBe(2);
    expect(instance.edges[0]).toEqual(
      expect.objectContaining({
        source: instance.nodes[0].id,
        target: instance.nodes[1].id,
        data: expect.objectContaining({
          waypoints: [{ x: 460, y: 370 }],
          editable: true,
        }),
      }),
    );
    expect(instance.edges[0].data?.flowBranches).toEqual([
      {
        id: 'yes',
        label: 'Yes',
        targetEdgeId: instance.edges[1].id,
      },
      {
        id: 'no',
        label: 'No',
        targetEdgeId: instance.edges[2].id,
      },
    ]);
  });
});
