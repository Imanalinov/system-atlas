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
  // Выбор обобщён до групп: списки id выбранных нод и связей (см. backlog #18, шаг 3).
  selectedNodeIds: string[];
  selectedEdgeIds: string[];
  // Активный инструмент доски (select/hand и т.д. — см. backlog #18, шаг 2).
  tool: EditorTool;
  // Совместимы по сигнатуре с React Flow useNodesState/useEdgesState (value | updater).
  setNodes: (value: SetValue<CanvasFlowNode[]>) => void;
  setEdges: (value: SetValue<CanvasFlowEdge[]>) => void;
  onNodesChange: (changes: NodeChange<CanvasFlowNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<CanvasFlowEdge>[]) => void;
  // Синхронизация выбора из React Flow (onSelectionChange) в канон стора.
  setSelection: (nodeIds: string[], edgeIds: string[]) => void;
  clearSelection: () => void;
  setTool: (tool: EditorTool) => void;
  // Сброс доски к пустому состоянию (стор глобальный — нужно при открытии другой диаграммы).
  resetBoard: () => void;
};

export const useEditorStore = create<EditorState>((set) => ({
  nodes: [],
  edges: [],
  selectedNodeIds: [],
  selectedEdgeIds: [],
  tool: 'select',
  setNodes: (value) => set((state) => ({ nodes: resolveSetValue(value, state.nodes) })),
  setEdges: (value) => set((state) => ({ edges: resolveSetValue(value, state.edges) })),
  onNodesChange: (changes) =>
    set((state) => ({ nodes: applyNodeChanges(changes, state.nodes) })),
  onEdgesChange: (changes) =>
    set((state) => ({ edges: applyEdgeChanges(changes, state.edges) })),
  setSelection: (nodeIds, edgeIds) =>
    set({ selectedNodeIds: nodeIds, selectedEdgeIds: edgeIds }),
  clearSelection: () => set({ selectedNodeIds: [], selectedEdgeIds: [] }),
  setTool: (tool) => set({ tool }),
  resetBoard: () =>
    set({
      nodes: [],
      edges: [],
      selectedNodeIds: [],
      selectedEdgeIds: [],
      tool: 'select',
    }),
}));
