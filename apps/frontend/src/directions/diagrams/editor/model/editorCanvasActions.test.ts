// Подмодуль diagrams: Проверяет адаптер мутаций canvas к каноническому editor store.

import { beforeEach, describe, expect, it } from 'vitest';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import { editorCanvasActions } from './editorCanvasActions';
import { useEditorStore } from './editorStore';

const blockNode = (id: string): CanvasFlowNode => ({
  id,
  type: 'diagramNode',
  position: { x: 0, y: 0 },
  data: {
    type: 'service',
    title: `Node ${id}`,
  },
});

const edge = (id: string): CanvasFlowEdge => ({
  id,
  type: 'labeled',
  source: 'a',
  target: 'b',
  data: {
    label: 'Authorize',
    labelPosition: 0.5,
  },
});

beforeEach(() => {
  useEditorStore.setState(useEditorStore.getInitialState(), true);
});

describe('editorCanvasActions', () => {
  it('делегирует snapshot и обновление элементов editor store', () => {
    useEditorStore.getState().setNodes([blockNode('a')]);
    useEditorStore.getState().setEdges([edge('e1')]);

    editorCanvasActions.takeSnapshot();
    editorCanvasActions.updateNodes((current) => [...current, blockNode('b')]);
    editorCanvasActions.updateEdges((current) =>
      current.map((currentEdge) =>
        currentEdge.id === 'e1'
          ? {
              ...currentEdge,
              data: {
                ...currentEdge.data,
                labelPosition: 0.75,
              },
            }
          : currentEdge,
      ),
    );

    const state = useEditorStore.getState();
    expect(state.nodes.map((node) => node.id)).toEqual(['a', 'b']);
    expect(state.edges[0].data?.labelPosition).toBe(0.75);
    expect(state.past).toHaveLength(1);
    expect(state.dirty).toBe(true);
  });
});
