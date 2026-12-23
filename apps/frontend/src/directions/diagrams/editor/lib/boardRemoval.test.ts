// Проверяет удаление с доски: блокировки, каскад связей и целостность progressive flow.

import { describe, expect, it } from 'vitest';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import { removeBoardElements } from './boardRemoval';

const block = (id: string, locked = false): CanvasFlowNode => ({
  id,
  type: 'diagramNode',
  position: { x: 0, y: 0 },
  data: { type: 'service', title: id, ...(locked ? { locked } : {}) },
});
const edge = (
  id: string,
  source: string,
  target: string,
  data: CanvasEdgeData = {},
): CanvasFlowEdge => ({
  id,
  type: 'labeled',
  source,
  target,
  data,
});
const ids = (items: { id: string }[] | undefined) =>
  items?.map((item) => item.id);

describe('removeBoardElements', () => {
  it('keeps locked nodes and edges', () => {
    const board = {
      nodes: [block('locked', true), block('free')],
      edges: [edge('locked-edge', 'locked', 'free', { locked: true })],
    };

    expect(
      removeBoardElements(board, {
        nodeIds: ['locked'],
        edgeIds: ['locked-edge'],
      }),
    ).toBeNull();
  });

  it('removes only unlocked elements of a mixed selection', () => {
    const next = removeBoardElements(
      {
        nodes: [block('locked', true), block('free'), block('other')],
        edges: [edge('kept', 'locked', 'other')],
      },
      { nodeIds: ['locked', 'free'], edgeIds: [] },
    );

    expect(ids(next?.nodes)).toEqual(['locked', 'other']);
    expect(ids(next?.edges)).toEqual(['kept']);
  });

  it('removes edges connected to a removed node in the same step', () => {
    const next = removeBoardElements(
      {
        nodes: [block('a'), block('b'), block('c')],
        edges: [edge('ab', 'a', 'b'), edge('bc', 'b', 'c')],
      },
      { nodeIds: ['a'], edgeIds: [] },
    );

    expect(ids(next?.nodes)).toEqual(['b', 'c']);
    expect(ids(next?.edges)).toEqual(['bc']);
  });

  it('closes the gap in flow order and drops a branch with a single option', () => {
    const next = removeBoardElements(
      {
        nodes: [block('a'), block('b')],
        edges: [
          edge('first', 'a', 'b', {
            flowOrder: 1,
            flowQuestion: 'Approved?',
            flowBranches: [
              { id: 'yes', label: 'Yes', targetEdgeId: 'second' },
              { id: 'no', label: 'No', targetEdgeId: 'third' },
            ],
          }),
          edge('second', 'a', 'b', { flowOrder: 2 }),
          edge('third', 'a', 'b', { flowOrder: 3 }),
          edge('plain', 'a', 'b'),
        ],
      },
      { nodeIds: [], edgeIds: ['second'] },
    );

    expect(next?.edges.map((item) => item.data)).toEqual([
      { flowOrder: 1 },
      { flowOrder: 2 },
      {},
    ]);
  });
});
