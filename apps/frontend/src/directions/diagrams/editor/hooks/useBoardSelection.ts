// Подмодуль diagrams: Отвечает за текущий выбор на доске: выбранные элементы, доступность групповых действий
// и выбор одного элемента из панелей.

import type { OnSelectionChangeParams } from '@xyflow/react';
import { useCallback, useMemo } from 'react';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import { canArrangeFlowNodes, canLayoutNodes } from '../lib/nodeLayout';

export function useBoardSelection() {
  const nodes = useEditorStore((state) => state.nodes);
  const edges = useEditorStore((state) => state.edges);
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const selectedNodeIds = useEditorStore((state) => state.selectedNodeIds);
  const selectedEdgeIds = useEditorStore((state) => state.selectedEdgeIds);
  const setSelection = useEditorStore((state) => state.setSelection);

  // Properties-панель показывает один элемент; группа (>1) даёт bbox и групповые действия.
  const totalSelected = selectedNodeIds.length + selectedEdgeIds.length;
  const isGroupSelection = totalSelected > 1;
  const selectedHasLockedNode = selectedNodeIds.some(
    (id) => nodes.find((node) => node.id === id)?.data.locked,
  );
  const canAlignSelection =
    !selectedHasLockedNode && canLayoutNodes(nodes, selectedNodeIds);
  const canDistributeSelection =
    !selectedHasLockedNode && canLayoutNodes(nodes, selectedNodeIds, 3);
  const canArrangeFlowSelection =
    !selectedHasLockedNode && canArrangeFlowNodes(nodes, selectedNodeIds);
  const selectedNodeId =
    totalSelected === 1 && selectedNodeIds.length === 1
      ? selectedNodeIds[0]
      : null;
  const selectedEdgeId =
    totalSelected === 1 && selectedEdgeIds.length === 1
      ? selectedEdgeIds[0]
      : null;

  const selectedNode = useMemo(
    () =>
      selectedNodeId
        ? nodes.find((node) => node.id === selectedNodeId)
        : undefined,
    [nodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () =>
      selectedEdgeId
        ? edges.find((edge) => edge.id === selectedEdgeId)
        : undefined,
    [edges, selectedEdgeId],
  );
  const selectedLayerLocked = Boolean(
    selectedNode?.data.locked || selectedEdge?.data?.locked,
  );

  const onSelectionChange = useCallback(
    ({ nodes: selected, edges: selectedEdges }: OnSelectionChangeParams) => {
      setSelection(
        selected.map((node) => node.id),
        selectedEdges.map((edge) => edge.id),
      );
    },
    [setSelection],
  );

  const selectOnlyNode = (nodeId: string) => {
    setNodes((current) =>
      current.map((node) =>
        node.id === nodeId
          ? { ...node, selected: true }
          : node.selected
            ? { ...node, selected: false }
            : node,
      ),
    );
    setEdges((current) =>
      current.map((edge) =>
        edge.selected ? { ...edge, selected: false } : edge,
      ),
    );
    setSelection([nodeId], []);
  };

  const selectOnlyEdge = (edgeId: string) => {
    setNodes((current) =>
      current.map((node) =>
        node.selected ? { ...node, selected: false } : node,
      ),
    );
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? { ...edge, selected: true }
          : edge.selected
            ? { ...edge, selected: false }
            : edge,
      ),
    );
    setSelection([], [edgeId]);
  };

  return {
    nodes,
    edges,
    selectedNodeIds,
    selectedEdgeIds,
    totalSelected,
    isGroupSelection,
    canAlignSelection,
    canDistributeSelection,
    canArrangeFlowSelection,
    selectedNodeId,
    selectedEdgeId,
    selectedNode,
    selectedEdge,
    selectedLayerLocked,
    onSelectionChange,
    selectOnlyNode,
    selectOnlyEdge,
  };
}

export type BoardSelection = ReturnType<typeof useBoardSelection>;
