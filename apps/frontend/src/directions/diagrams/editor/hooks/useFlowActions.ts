// Управляет progressive flow как упорядоченным слоем поверх связей диаграммы.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { CanvasEdgeData } from '@/directions/diagrams/core/model/editor';
import { useEditorStore } from '../model/editorStore';

export function useFlowActions() {
  const { t } = useTranslation('diagrams');
  const edges = useEditorStore((state) => state.edges);
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const setSelection = useEditorStore((state) => state.setSelection);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);

  const flowEdges = useMemo(
    () =>
      edges
        .filter((edge) => typeof edge.data?.flowOrder === 'number')
        .sort(
          (left, right) =>
            (left.data?.flowOrder ?? 0) - (right.data?.flowOrder ?? 0),
        ),
    [edges],
  );

  const selectFlowEdge = (edgeId: string) => {
    setNodes((current) =>
      current.map((node) =>
        node.selected ? { ...node, selected: false } : node,
      ),
    );
    setEdges((current) =>
      current.map((edge) => ({ ...edge, selected: edge.id === edgeId })),
    );
    setSelection([], [edgeId]);
  };

  const addFlowStep = (edgeId: string) => {
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              data: {
                ...edge.data,
                flowOrder: flowEdges.length + 1,
                flowTitle:
                  edge.data?.flowTitle ??
                  edge.data?.label ??
                  t('editor.flowStepDefault', { number: flowEdges.length + 1 }),
              },
            }
          : edge,
      ),
    );
  };

  const patchFlowStep = (edgeId: string, patch: Partial<CanvasEdgeData>) => {
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? { ...edge, data: { ...edge.data, ...patch } }
          : edge,
      ),
    );
  };

  const moveFlowStep = (edgeId: string, direction: -1 | 1) => {
    const index = flowEdges.findIndex((edge) => edge.id === edgeId);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= flowEdges.length) return;

    const reordered = [...flowEdges];
    [reordered[index], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[index],
    ];
    const orders = new Map(
      reordered.map((edge, order) => [edge.id, order + 1]),
    );

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => {
        const flowOrder = orders.get(edge.id);
        return flowOrder
          ? { ...edge, data: { ...edge.data, flowOrder } }
          : edge;
      }),
    );
  };

  const removeFlowStep = (edgeId: string) => {
    const remainingIds = flowEdges
      .filter((edge) => edge.id !== edgeId)
      .map((edge) => edge.id);
    const orders = new Map(remainingIds.map((id, order) => [id, order + 1]));

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => {
        if (edge.id === edgeId) {
          const data = { ...edge.data };
          delete data.flowOrder;
          delete data.flowTitle;
          delete data.flowDescription;
          return { ...edge, data };
        }
        const flowOrder = orders.get(edge.id);
        return flowOrder
          ? { ...edge, data: { ...edge.data, flowOrder } }
          : edge;
      }),
    );
  };

  return {
    selectFlowEdge,
    addFlowStep,
    patchFlowStep,
    moveFlowStep,
    removeFlowStep,
  };
}
