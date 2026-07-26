// Подмодуль diagrams: Проверяет адаптер мутаций canvas к каноническому editor store.

import { beforeEach, describe, expect, it } from 'vitest';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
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

beforeEach(() => {
  useEditorStore.setState(useEditorStore.getInitialState(), true);
});

describe('editorCanvasActions', () => {
  it('делегирует snapshot и обновление нод editor store', () => {
    useEditorStore.getState().setNodes([blockNode('a')]);

    editorCanvasActions.takeSnapshot();
    editorCanvasActions.updateNodes((current) => [...current, blockNode('b')]);

    const state = useEditorStore.getState();
    expect(state.nodes.map((node) => node.id)).toEqual(['a', 'b']);
    expect(state.past).toHaveLength(1);
    expect(state.dirty).toBe(true);
  });
});
