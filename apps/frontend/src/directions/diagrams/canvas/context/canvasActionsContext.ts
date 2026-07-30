// Подмодуль diagrams: Описывает узкий контракт мутаций между canvas-компонентами и владельцем изменяемого состояния.

import { createContext, useContext } from 'react';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';

export type CanvasActions = {
  takeSnapshot: () => void;
  updateNodes: (
    updater: (current: CanvasFlowNode[]) => CanvasFlowNode[],
  ) => void;
  updateEdges: (
    updater: (current: CanvasFlowEdge[]) => CanvasFlowEdge[],
  ) => void;
};

const CanvasActionsContext = createContext<CanvasActions | null>(null);

export const CanvasActionsProvider = CanvasActionsContext.Provider;

export const useCanvasActions = (): CanvasActions => {
  const actions = useContext(CanvasActionsContext);
  if (!actions) {
    throw new Error('CanvasActionsProvider is required for canvas rendering.');
  }
  return actions;
};
