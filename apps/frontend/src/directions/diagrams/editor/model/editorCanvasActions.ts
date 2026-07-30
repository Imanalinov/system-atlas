// Подмодуль diagrams: Адаптирует editor store к узкому контракту мутаций canvas.

import type { CanvasActions } from '@/directions/diagrams/canvas/context/canvasActionsContext';
import { useEditorStore } from './editorStore';

export const editorCanvasActions: CanvasActions = {
  takeSnapshot: () => useEditorStore.getState().takeSnapshot(),
  updateNodes: (updater) => useEditorStore.getState().setNodes(updater),
  updateEdges: (updater) => useEditorStore.getState().setEdges(updater),
};
