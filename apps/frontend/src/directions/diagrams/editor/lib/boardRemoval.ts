// Удаляет элементы доски одним шагом: учитывает блокировки, связи удалённых блоков и progressive flow.

import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import { removeNodesPreservingFrameChildren } from './boardNodes';

type Board = {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
};

type BoardSelection = {
  nodeIds: string[];
  edgeIds: string[];
};

// Удаление шага очищает ведущие к нему варианты (развилка с одним вариантом перестаёт быть
// развилкой) и закрывает разрыв в нумерации оставшихся шагов.
const removeEdgesAndFlowReferences = (
  edges: CanvasFlowEdge[],
  removedEdgeIds: Set<string>,
): CanvasFlowEdge[] => {
  const remaining = edges.filter((edge) => !removedEdgeIds.has(edge.id));
  const removesFlowStep = edges.some(
    (edge) =>
      removedEdgeIds.has(edge.id) && typeof edge.data?.flowOrder === 'number',
  );
  if (!removesFlowStep) return remaining;

  const orders = new Map(
    remaining
      .filter((edge) => typeof edge.data?.flowOrder === 'number')
      .sort(
        (left, right) =>
          (left.data?.flowOrder ?? 0) - (right.data?.flowOrder ?? 0),
      )
      .map((edge, index) => [edge.id, index + 1]),
  );

  return remaining.map((edge) => {
    const flowOrder = orders.get(edge.id);
    if (!flowOrder) return edge;

    const data = { ...edge.data, flowOrder };
    if (data.flowBranches) {
      const branches = data.flowBranches.filter(
        (branch) => !removedEdgeIds.has(branch.targetEdgeId),
      );
      if (branches.length >= 2) {
        data.flowBranches = branches;
      } else {
        delete data.flowQuestion;
        delete data.flowBranches;
      }
    }
    return { ...edge, data };
  });
};

// Возвращает null, если удалять нечего: выбор пуст или целиком заблокирован.
export function removeBoardElements(
  { nodes, edges }: Board,
  selection: BoardSelection,
): Board | null {
  const requestedNodeIds = new Set(selection.nodeIds);
  const requestedEdgeIds = new Set(selection.edgeIds);
  const removedNodeIds = new Set(
    nodes
      .filter((node) => requestedNodeIds.has(node.id) && !node.data.locked)
      .map((node) => node.id),
  );
  const removedEdgeIds = new Set(
    edges
      .filter(
        (edge) =>
          (requestedEdgeIds.has(edge.id) && !edge.data?.locked) ||
          // Связь без одного из блоков существовать не может, даже заблокированная.
          removedNodeIds.has(edge.source) ||
          removedNodeIds.has(edge.target),
      )
      .map((edge) => edge.id),
  );
  if (removedNodeIds.size === 0 && removedEdgeIds.size === 0) return null;

  return {
    nodes:
      removedNodeIds.size > 0
        ? removeNodesPreservingFrameChildren(nodes, removedNodeIds)
        : nodes,
    edges: removeEdgesAndFlowReferences(edges, removedEdgeIds),
  };
}
