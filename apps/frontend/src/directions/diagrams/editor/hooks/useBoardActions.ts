// Подмодуль diagrams: Отвечает за единый набор действий над каноном доски для экрана редактора.
// Собирает выбор и действия по областям; здесь остаются удаление и границы правки поля.

import { useRef } from 'react';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import { removeBoardElements } from '../lib/boardRemoval';
import { useBoardSelection } from './useBoardSelection';
import { useClipboardActions } from './useClipboardActions';
import { useConnectionActions } from './useConnectionActions';
import { useFlowActions } from './useFlowActions';
import { useLayerActions } from './useLayerActions';
import { useLayoutActions } from './useLayoutActions';
import { useNodeActions } from './useNodeActions';

export function useBoardActions(editable: boolean) {
  const selection = useBoardSelection();
  const connectionActions = useConnectionActions(selection);
  const nodeActions = useNodeActions(selection);
  const layoutActions = useLayoutActions(selection, editable);
  const layerActions = useLayerActions(selection, editable);
  const clipboardActions = useClipboardActions(selection, editable);
  const flowActions = useFlowActions();
  const { nodes, edges, selectedNodeIds, selectedEdgeIds } = selection;
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const clearSelection = useEditorStore((state) => state.clearSelection);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);
  // Снимок перед редактированием поля в Properties: один шаг истории на один фокус поля.
  const propertyEditSnapshotRef = useRef<string | null>(null);

  // Один снимок истории на всё удаление: undo возвращает блок вместе с его связями.
  const deleteElements = (nodeIds: string[], edgeIds: string[]) => {
    if (!editable) return;
    const next = removeBoardElements({ nodes, edges }, { nodeIds, edgeIds });
    if (!next) return;

    takeSnapshot();
    setNodes(next.nodes);
    setEdges(next.edges);
    clearSelection();
  };

  const deleteNodeById = (nodeId: string) => deleteElements([nodeId], []);

  const deleteEdgeById = (edgeId: string) => deleteElements([], [edgeId]);

  const deleteSelected = () => deleteElements(selectedNodeIds, selectedEdgeIds);

  const beginPropertyEdit = (key: string) => {
    if (!editable || propertyEditSnapshotRef.current === key) {
      return;
    }
    takeSnapshot();
    propertyEditSnapshotRef.current = key;
  };

  const endPropertyEdit = () => {
    propertyEditSnapshotRef.current = null;
  };

  return {
    ...selection,
    ...connectionActions,
    ...nodeActions,
    ...layoutActions,
    ...layerActions,
    ...clipboardActions,
    ...flowActions,
    deleteNodeById,
    deleteEdgeById,
    deleteSelected,
    beginPropertyEdit,
    endPropertyEdit,
  };
}

export type BoardActions = ReturnType<typeof useBoardActions>;
