// Подмодуль diagrams: Тесты канонического стора редактора: история undo/redo, жесты, dirty-флаг, сбросы доски.

import type { EdgeChange, NodeChange } from '@xyflow/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import { useEditorStore } from './editorStore';

const blockNode = (id: string, x = 0, y = 0): CanvasFlowNode => ({
  id,
  type: 'diagramNode',
  position: { x, y },
  data: { type: 'service', title: `Node ${id}` },
});

const edge = (id: string, source: string, target: string): CanvasFlowEdge => ({
  id,
  type: 'labeled',
  source,
  target,
  data: {},
});

const state = () => useEditorStore.getState();

beforeEach(() => {
  useEditorStore.setState(useEditorStore.getInitialState(), true);
});

describe('setNodes / setEdges', () => {
  it('принимает значение и updater, как React-сеттеры', () => {
    state().setNodes([blockNode('a')]);
    expect(state().nodes).toHaveLength(1);

    state().setNodes((prev) => [...prev, blockNode('b')]);
    expect(state().nodes.map((node) => node.id)).toEqual(['a', 'b']);

    state().setEdges([edge('e1', 'a', 'b')]);
    expect(state().edges).toHaveLength(1);
  });

  it('сами по себе не трогают историю и dirty (снимок берёт вызывающий код)', () => {
    state().setNodes([blockNode('a')]);
    expect(state().past).toHaveLength(0);
    expect(state().dirty).toBe(false);
  });
});

describe('takeSnapshot / undo / redo', () => {
  it('undo возвращает прошлый снимок, redo — обратно', () => {
    state().setNodes([blockNode('a')]);
    state().takeSnapshot();
    state().setNodes((prev) => [...prev, blockNode('b')]);

    state().undo();
    expect(state().nodes.map((node) => node.id)).toEqual(['a']);

    state().redo();
    expect(state().nodes.map((node) => node.id)).toEqual(['a', 'b']);
  });

  it('undo/redo без истории — no-op', () => {
    state().setNodes([blockNode('a')]);
    state().undo();
    expect(state().nodes.map((node) => node.id)).toEqual(['a']);
    state().redo();
    expect(state().nodes.map((node) => node.id)).toEqual(['a']);
  });

  it('undo снимает selected-флаги и чистит выбор', () => {
    state().setNodes([{ ...blockNode('a'), selected: true }]);
    state().setSelection(['a'], []);
    state().takeSnapshot();
    state().setNodes((prev) => [...prev, blockNode('b')]);

    state().undo();
    expect(state().nodes[0].selected).toBe(false);
    expect(state().selectedNodeIds).toEqual([]);
    expect(state().selectedEdgeIds).toEqual([]);
  });

  it('новый снимок очищает future (ветка redo обрезается)', () => {
    state().takeSnapshot();
    state().setNodes([blockNode('a')]);
    state().undo();
    expect(state().future).toHaveLength(1);

    state().takeSnapshot();
    expect(state().future).toHaveLength(0);
  });

  it('дедуп: повторный снимок без изменений не плодит шаг', () => {
    state().setNodes([blockNode('a')]);
    state().takeSnapshot();
    state().takeSnapshot();
    expect(state().past).toHaveLength(1);
  });

  it('история ограничена лимитом', () => {
    for (let index = 0; index < 150; index += 1) {
      state().takeSnapshot();
      state().setNodes([blockNode(`n${index}`)]);
    }
    expect(state().past.length).toBeLessThanOrEqual(100);
  });
});

describe('onNodesChange: жесты и история', () => {
  const dragChange = (
    id: string,
    x: number,
    dragging: boolean,
  ): NodeChange<CanvasFlowNode> => ({
    id,
    type: 'position',
    position: { x, y: 0 },
    dragging,
  });

  it('drag-жест: серия position-изменений — один шаг истории', () => {
    state().setNodes([blockNode('a')]);

    state().onNodesChange([dragChange('a', 10, true)]);
    state().onNodesChange([dragChange('a', 20, true)]);
    state().onNodesChange([dragChange('a', 30, false)]);

    expect(state().past).toHaveLength(1);
    state().undo();
    expect(state().nodes[0].position.x).toBe(0);
  });

  it('второй drag-жест — отдельный шаг истории', () => {
    state().setNodes([blockNode('a')]);

    state().onNodesChange([dragChange('a', 10, true)]);
    state().onNodesChange([dragChange('a', 10, false)]);
    state().onNodesChange([dragChange('a', 50, true)]);
    state().onNodesChange([dragChange('a', 50, false)]);

    expect(state().past).toHaveLength(2);
  });

  it('measurement-события dimensions (без resizing) не создают историю и dirty', () => {
    state().setNodes([blockNode('a')]);

    state().onNodesChange([
      {
        id: 'a',
        type: 'dimensions',
        dimensions: { width: 200, height: 80 },
      } as NodeChange<CanvasFlowNode>,
    ]);

    expect(state().past).toHaveLength(0);
    expect(state().dirty).toBe(false);
  });

  it('реальный resize (resizing: boolean) создаёт историю и dirty', () => {
    state().setNodes([blockNode('a')]);

    state().onNodesChange([
      {
        id: 'a',
        type: 'dimensions',
        dimensions: { width: 300, height: 120 },
        resizing: true,
      } as NodeChange<CanvasFlowNode>,
    ]);

    expect(state().past).toHaveLength(1);
    expect(state().dirty).toBe(true);
  });

  it('select-изменения не создают историю и dirty', () => {
    state().setNodes([blockNode('a')]);
    state().onNodesChange([{ id: 'a', type: 'select', selected: true }]);

    expect(state().past).toHaveLength(0);
    expect(state().dirty).toBe(false);
  });

  it('удаление frame через React Flow сохраняет дочернюю ноду на месте', () => {
    const frame: CanvasFlowNode = {
      id: 'frame',
      type: 'frameNode',
      position: { x: 100, y: 80 },
      width: 400,
      height: 300,
      data: { title: 'Frame', color: 'gray' },
    };
    const child = {
      ...blockNode('child', 40, 50),
      parentId: frame.id,
    };
    state().setNodes([frame, child]);

    state().onNodesChange([{ id: frame.id, type: 'remove' }]);

    expect(state().nodes).toHaveLength(1);
    expect(state().nodes[0]).toMatchObject({
      id: child.id,
      position: { x: 140, y: 130 },
    });
    expect(state().nodes[0].parentId).toBeUndefined();
  });
});

describe('onEdgesChange', () => {
  it('remove связи создаёт историю и dirty', () => {
    state().setNodes([blockNode('a'), blockNode('b')]);
    state().setEdges([edge('e1', 'a', 'b')]);

    state().onEdgesChange([
      { id: 'e1', type: 'remove' } as EdgeChange<CanvasFlowEdge>,
    ]);

    expect(state().edges).toHaveLength(0);
    expect(state().past).toHaveLength(1);
    expect(state().dirty).toBe(true);
  });

  it('select связи не трогает историю и dirty', () => {
    state().setEdges([edge('e1', 'a', 'b')]);
    state().onEdgesChange([{ id: 'e1', type: 'select', selected: true }]);

    expect(state().past).toHaveLength(0);
    expect(state().dirty).toBe(false);
  });
});

describe('dirty-флаг', () => {
  it('takeSnapshot, undo и redo помечают dirty', () => {
    state().takeSnapshot();
    expect(state().dirty).toBe(true);

    state().markSaved();
    state().setNodes([blockNode('a')]);
    state().takeSnapshot();
    state().setNodes([]);
    state().markSaved();

    state().undo();
    expect(state().dirty).toBe(true);
    state().markSaved();
    state().redo();
    expect(state().dirty).toBe(true);
  });

  it('markDirty/markSaved управляют флагом; история при markSaved не теряется', () => {
    state().markDirty();
    expect(state().dirty).toBe(true);

    state().takeSnapshot();
    state().setNodes([blockNode('a')]);
    state().markSaved();

    expect(state().dirty).toBe(false);
    expect(state().past).toHaveLength(1);
    state().undo();
    expect(state().nodes).toHaveLength(0);
  });

  it('старый save не снимает dirty с более новой revision', () => {
    state().markDirty();
    const savingRevision = state().revision;

    state().markDirty();
    state().markSaved(savingRevision);

    expect(state().dirty).toBe(true);
    expect(state().revision).toBe(savingRevision + 1);
  });

  it('save текущей revision снимает dirty', () => {
    state().markDirty();

    state().markSaved(state().revision);

    expect(state().dirty).toBe(false);
  });
});

describe('replaceBoard / resetBoard', () => {
  it('replaceBoard заменяет контент и сбрасывает историю, выбор и dirty', () => {
    state().setNodes([blockNode('old')]);
    state().takeSnapshot();
    state().setSelection(['old'], []);

    state().replaceBoard([blockNode('new')], []);

    expect(state().nodes.map((node) => node.id)).toEqual(['new']);
    expect(state().past).toHaveLength(0);
    expect(state().future).toHaveLength(0);
    expect(state().selectedNodeIds).toEqual([]);
    expect(state().dirty).toBe(false);
    expect(state().revision).toBe(0);
  });

  it('resetBoard дополнительно возвращает инструмент в select', () => {
    state().setTool('hand');
    state().markDirty();

    state().resetBoard();

    expect(state().tool).toBe('select');
    expect(state().nodes).toHaveLength(0);
    expect(state().dirty).toBe(false);
    expect(state().revision).toBe(0);
  });
});
