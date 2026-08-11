// Управляет progressive flow как упорядоченным слоем поверх связей диаграммы.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { newElementId } from '@/directions/diagrams/core/lib/id';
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

  const addFlowBranch = (edgeId: string) => {
    const stepIndex = flowEdges.findIndex((edge) => edge.id === edgeId);
    const targets = flowEdges.slice(stepIndex + 1, stepIndex + 3);
    if (stepIndex < 0 || targets.length < 2) return;

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              data: {
                ...edge.data,
                flowQuestion: t('editor.flowBranchQuestionFallback'),
                flowBranches: targets.map((target, index) => ({
                  id: newElementId(),
                  label: t('editor.flowBranchOptionDefault', {
                    number: index + 1,
                  }),
                  targetEdgeId: target.id,
                })),
              },
            }
          : edge,
      ),
    );
  };

  const addFlowBranchOption = (edgeId: string) => {
    const stepIndex = flowEdges.findIndex((edge) => edge.id === edgeId);
    const step = flowEdges[stepIndex];
    const usedTargets = new Set(
      step?.data?.flowBranches?.map((branch) => branch.targetEdgeId) ?? [],
    );
    const target = flowEdges
      .slice(stepIndex + 1)
      .find((candidate) => !usedTargets.has(candidate.id));
    if (!step || !target) return;

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              data: {
                ...edge.data,
                flowBranches: [
                  ...(edge.data?.flowBranches ?? []),
                  {
                    id: newElementId(),
                    label: t('editor.flowBranchOptionDefault', {
                      number: (edge.data?.flowBranches?.length ?? 0) + 1,
                    }),
                    targetEdgeId: target.id,
                  },
                ],
              },
            }
          : edge,
      ),
    );
  };

  const removeFlowBranchOption = (edgeId: string, branchId: string) => {
    const step = flowEdges.find((edge) => edge.id === edgeId);
    if (!step?.data?.flowBranches) return;
    const remaining = step.data.flowBranches.filter(
      (branch) => branch.id !== branchId,
    );

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => {
        if (edge.id !== edgeId) return edge;
        const data = { ...edge.data };
        if (remaining.length < 2) {
          delete data.flowQuestion;
          delete data.flowBranches;
        } else {
          data.flowBranches = remaining;
        }
        return { ...edge, data };
      }),
    );
  };

  const removeFlowBranch = (edgeId: string) => {
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => {
        if (edge.id !== edgeId) return edge;
        const data = { ...edge.data };
        delete data.flowQuestion;
        delete data.flowBranches;
        return { ...edge, data };
      }),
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
        if (!flowOrder) return edge;

        const data = { ...edge.data, flowOrder };
        if (data.flowBranches) {
          const validBranches = data.flowBranches.filter(
            (branch) =>
              (orders.get(branch.targetEdgeId) ?? 0) > flowOrder,
          );
          if (validBranches.length >= 2) {
            data.flowBranches = validBranches;
          } else {
            delete data.flowQuestion;
            delete data.flowBranches;
          }
        }
        return { ...edge, data };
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
          delete data.flowQuestion;
          delete data.flowBranches;
          return { ...edge, data };
        }
        const remainingBranches = edge.data?.flowBranches?.filter(
          (branch) => branch.targetEdgeId !== edgeId,
        );
        const data = { ...edge.data };
        if (remainingBranches && remainingBranches.length >= 2) {
          data.flowBranches = remainingBranches;
        } else if (edge.data?.flowBranches) {
          delete data.flowQuestion;
          delete data.flowBranches;
        }
        const flowOrder = orders.get(edge.id);
        return flowOrder
          ? { ...edge, data: { ...data, flowOrder } }
          : { ...edge, data };
      }),
    );
  };

  return {
    selectFlowEdge,
    addFlowStep,
    patchFlowStep,
    addFlowBranch,
    addFlowBranchOption,
    removeFlowBranchOption,
    removeFlowBranch,
    moveFlowStep,
    removeFlowStep,
  };
}
