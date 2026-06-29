// Канонический стор редактора диаграмм-доски: ноды, связи и выбор.
// React Flow — контролируемый слой рендера, источник правды здесь (см. backlog #18/#20).

import {
  applyEdgeChanges,
  applyNodeChanges,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import { create } from 'zustand';
import type { CanvasFlowEdge, CanvasFlowNode, EditorTool } from '../types/editor';

// Значение или updater — повторяет сигнатуру React-сеттеров, чтобы вызовы не менялись.
type SetValue<T> = T | ((prev: T) => T);

const resolveSetValue = <T>(value: SetValue<T>, prev: T): T =>
  typeof value === 'function' ? (value as (prev: T) => T)(prev) : value;

type EditorState = {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  // Активный инструмент доски (select/hand и т.д. — см. backlog #18, шаг 2).
  tool: EditorTool;
  // Совместимы по сигнатуре с React Flow useNodesState/useEdgesState (value | updater).
  setNodes: (value: SetValue<CanvasFlowNode[]>) => void;
  setEdges: (value: SetValue<CanvasFlowEdge[]>) => void;
  onNodesChange: (changes: NodeChange<CanvasFlowNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<CanvasFlowEdge>[]) => void;
  setSelectedNodeId: (id: string | null) => void;
  setSelectedEdgeId: (id: string | null) => void;
  setTool: (tool: EditorTool) => void;
  // Сброс доски к пустому состоянию (стор глобальный — нужно при открытии другой диаграммы).
  resetBoard: () => void;
};

export const useEditorStore = create<EditorState>((set) => ({
  nodes: [],
  edges: [],
  selectedNodeId: null,
  selectedEdgeId: null,
  tool: 'select',
  setNodes: (value) => set((state) => ({ nodes: resolveSetValue(value, state.nodes) })),
  setEdges: (value) => set((state) => ({ edges: resolveSetValue(value, state.edges) })),
  onNodesChange: (changes) =>
    set((state) => ({ nodes: applyNodeChanges(changes, state.nodes) })),
  onEdgesChange: (changes) =>
    set((state) => ({ edges: applyEdgeChanges(changes, state.edges) })),
  setSelectedNodeId: (id) => set({ selectedNodeId: id }),
  setSelectedEdgeId: (id) => set({ selectedEdgeId: id }),
  setTool: (tool) => set({ tool }),
  resetBoard: () =>
    set({ nodes: [], edges: [], selectedNodeId: null, selectedEdgeId: null, tool: 'select' }),
}));
