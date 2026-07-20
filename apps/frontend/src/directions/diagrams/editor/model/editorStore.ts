// Подмодуль diagrams: Канонический стор редактора диаграмм-доски: ноды, связи, выбор и история изменений (undo/redo).
// React Flow — контролируемый слой рендера, источник правды здесь (см. backlog #18/#20).

import {
  applyEdgeChanges,
  applyNodeChanges,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import { create } from 'zustand';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
  EditorTool,
} from '@/directions/diagrams/core/model/editor';
import { removeNodesPreservingFrameChildren } from '@/directions/diagrams/editor/lib/boardNodes';

// Значение или updater — повторяет сигнатуру React-сеттеров, чтобы вызовы не менялись.
type SetValue<T> = T | ((prev: T) => T);

const resolveSetValue = <T>(value: SetValue<T>, prev: T): T =>
  typeof value === 'function' ? (value as (prev: T) => T)(prev) : value;

// Снимок доски для истории изменений: только канон контента (ноды + связи), без выбора/инструмента.
type BoardSnapshot = {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
};

type HistoryGesture = 'nodes' | 'edges' | null;

// Глубина истории — чтобы стек не рос бесконечно при долгой сессии.
const HISTORY_LIMIT = 100;

// Снимает выбор с восстановленных нод/связей, чтобы selected-флаги совпадали с пустым выбором.
const deselect = <T extends { selected?: boolean }>(items: T[]): T[] =>
  items.map((item) => (item.selected ? { ...item, selected: false } : item));

const pushSnapshot = (state: EditorState) => {
  const last = state.past[state.past.length - 1];
  // Дедуп: если с прошлого снимка ноды/связи не менялись (ссылки те же), не плодим пустой шаг.
  if (last && last.nodes === state.nodes && last.edges === state.edges) {
    return state.past;
  }
  return [...state.past, { nodes: state.nodes, edges: state.edges }].slice(
    -HISTORY_LIMIT,
  );
};

// Изменение контента (не выбора): dimensions считается только при реальном ресайзе
// (resizing: boolean), иначе measurement-события React Flow при загрузке дают фантомный
// шаг истории и ложный dirty-флаг.
const isContentNodeChange = (change: NodeChange<CanvasFlowNode>) =>
  change.type === 'position' ||
  (change.type === 'dimensions' && typeof change.resizing === 'boolean') ||
  change.type === 'remove' ||
  change.type === 'add' ||
  change.type === 'replace';

const isContentEdgeChange = (change: EdgeChange<CanvasFlowEdge>) =>
  change.type === 'remove' || change.type === 'add';

const isContinuingNodeGesture = (change: NodeChange<CanvasFlowNode>) =>
  (change.type === 'position' && change.dragging) ||
  (change.type === 'dimensions' && change.resizing);

const isEndingNodeGesture = (change: NodeChange<CanvasFlowNode>) =>
  (change.type === 'position' && change.dragging === false) ||
  (change.type === 'dimensions' && change.resizing === false);

type EditorState = {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  // Выбор обобщён до групп: списки id выбранных нод и связей (см. backlog #18, шаг 3).
  selectedNodeIds: string[];
  selectedEdgeIds: string[];
  // Активный инструмент доски (select/hand и т.д. — см. backlog #18, шаг 2).
  tool: EditorTool;
  // История изменений доски: past — для undo, future — для redo (см. backlog #18, undo/redo).
  past: BoardSnapshot[];
  future: BoardSnapshot[];
  // Drag/resize идут потоком React Flow-событий; один жест должен быть одним шагом истории.
  historyGesture: HistoryGesture;
  // Есть ли несохранённые изменения с момента загрузки/последнего сохранения (защита от потери работы).
  dirty: boolean;
  // Монотонная версия локальных правок: save снимает dirty только для той же revision.
  revision: number;
  // Совместимы по сигнатуре с React Flow useNodesState/useEdgesState (value | updater).
  setNodes: (value: SetValue<CanvasFlowNode[]>) => void;
  setEdges: (value: SetValue<CanvasFlowEdge[]>) => void;
  onNodesChange: (changes: NodeChange<CanvasFlowNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<CanvasFlowEdge>[]) => void;
  // Синхронизация выбора из React Flow (onSelectionChange) в канон стора.
  setSelection: (nodeIds: string[], edgeIds: string[]) => void;
  clearSelection: () => void;
  setTool: (tool: EditorTool) => void;
  // Помечает несохранённые изменения вне канона доски (например, правку заголовка диаграммы).
  markDirty: () => void;
  // Сбрасывает dirty после успешного сохранения (история при этом сохраняется).
  markSaved: (revision?: number) => void;
  // Кладёт текущий снимок доски в историю (вызывать ПЕРЕД изменением; чистит future).
  takeSnapshot: () => void;
  undo: () => void;
  redo: () => void;
  // Заменяет доску целиком и сбрасывает историю (загрузка/сохранение диаграммы).
  replaceBoard: (nodes: CanvasFlowNode[], edges: CanvasFlowEdge[]) => void;
  // Сброс доски к пустому состоянию (стор глобальный — нужно при открытии другой диаграммы).
  resetBoard: () => void;
};

export const useEditorStore = create<EditorState>((set) => ({
  nodes: [],
  edges: [],
  selectedNodeIds: [],
  selectedEdgeIds: [],
  tool: 'select',
  past: [],
  future: [],
  historyGesture: null,
  dirty: false,
  revision: 0,
  setNodes: (value) =>
    set((state) => ({ nodes: resolveSetValue(value, state.nodes) })),
  setEdges: (value) =>
    set((state) => ({ edges: resolveSetValue(value, state.edges) })),
  onNodesChange: (changes) =>
    set((state) => {
      const shouldSaveHistory = changes.some(isContentNodeChange);
      const shouldStartHistory =
        shouldSaveHistory && state.historyGesture !== 'nodes';
      const shouldKeepGesture = changes.some(isContinuingNodeGesture);
      const shouldEndGesture = changes.some(isEndingNodeGesture);
      const removedNodeIds = new Set(
        changes
          .filter((change) => change.type === 'remove')
          .map((change) => change.id),
      );
      const nodesBeforeOtherChanges =
        removedNodeIds.size > 0
          ? removeNodesPreservingFrameChildren(state.nodes, removedNodeIds)
          : state.nodes;
      const nonRemoveChanges = changes.filter(
        (change) => change.type !== 'remove',
      );

      return {
        nodes: applyNodeChanges(nonRemoveChanges, nodesBeforeOtherChanges),
        past: shouldStartHistory ? pushSnapshot(state) : state.past,
        future: shouldStartHistory ? [] : state.future,
        dirty: state.dirty || shouldSaveHistory,
        revision: shouldSaveHistory ? state.revision + 1 : state.revision,
        historyGesture: shouldEndGesture
          ? null
          : shouldStartHistory && shouldKeepGesture
            ? 'nodes'
            : state.historyGesture,
      };
    }),
  onEdgesChange: (changes) =>
    set((state) => {
      const isContentChange = changes.some(isContentEdgeChange);
      const shouldStartHistory =
        isContentChange && state.historyGesture !== 'edges';

      return {
        edges: applyEdgeChanges(changes, state.edges),
        past: shouldStartHistory ? pushSnapshot(state) : state.past,
        future: shouldStartHistory ? [] : state.future,
        dirty: state.dirty || isContentChange,
        revision: isContentChange ? state.revision + 1 : state.revision,
        historyGesture: null,
      };
    }),
  setSelection: (nodeIds, edgeIds) =>
    set({ selectedNodeIds: nodeIds, selectedEdgeIds: edgeIds }),
  clearSelection: () => set({ selectedNodeIds: [], selectedEdgeIds: [] }),
  setTool: (tool) => set({ tool }),
  markDirty: () =>
    set((state) => ({ dirty: true, revision: state.revision + 1 })),
  markSaved: (revision) =>
    set((state) =>
      revision === undefined || revision === state.revision
        ? { dirty: false }
        : {},
    ),
  takeSnapshot: () =>
    set((state) => {
      return {
        past: pushSnapshot(state),
        future: [],
        // Снимок берётся перед мутацией контента — значит, контент сейчас изменится.
        dirty: true,
        revision: state.revision + 1,
        historyGesture: null,
      };
    }),
  undo: () =>
    set((state) => {
      const previous = state.past[state.past.length - 1];
      if (!previous) {
        return {};
      }
      return {
        past: state.past.slice(0, -1),
        future: [{ nodes: state.nodes, edges: state.edges }, ...state.future],
        nodes: deselect(previous.nodes),
        edges: deselect(previous.edges),
        selectedNodeIds: [],
        selectedEdgeIds: [],
        dirty: true,
        revision: state.revision + 1,
        historyGesture: null,
      };
    }),
  redo: () =>
    set((state) => {
      const next = state.future[0];
      if (!next) {
        return {};
      }
      return {
        past: [...state.past, { nodes: state.nodes, edges: state.edges }].slice(
          -HISTORY_LIMIT,
        ),
        future: state.future.slice(1),
        nodes: deselect(next.nodes),
        edges: deselect(next.edges),
        selectedNodeIds: [],
        selectedEdgeIds: [],
        dirty: true,
        revision: state.revision + 1,
        historyGesture: null,
      };
    }),
  replaceBoard: (nodes, edges) =>
    set({
      nodes,
      edges,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      dirty: false,
      revision: 0,
      historyGesture: null,
    }),
  resetBoard: () =>
    set({
      nodes: [],
      edges: [],
      selectedNodeIds: [],
      selectedEdgeIds: [],
      tool: 'select',
      past: [],
      future: [],
      dirty: false,
      revision: 0,
      historyGesture: null,
    }),
}));
