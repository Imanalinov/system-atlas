// Подмодуль diagrams: Формирует и инстанцирует внутренний clipboard доски с remap UUID, subflow-структуры и шагов flow.

import { newElementId } from '@/directions/diagrams/core/lib/id';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';

export type BoardClipboard = {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
};

const absolutePosition = (
  node: CanvasFlowNode,
  nodesById: Map<string, CanvasFlowNode>,
): { x: number; y: number } => {
  const parent = node.parentId ? nodesById.get(node.parentId) : undefined;
  if (!parent) return node.position;
  const origin = absolutePosition(parent, nodesById);
  return { x: origin.x + node.position.x, y: origin.y + node.position.y };
};

const cloneNodeData = (node: CanvasFlowNode): CanvasFlowNode => {
  const clone = {
    ...node,
    position: { ...node.position },
    data: structuredClone(node.data),
    selected: false,
  };
  delete clone.measured;
  delete clone.dragging;
  return clone as CanvasFlowNode;
};

const cloneEdgeData = (edge: CanvasFlowEdge): CanvasFlowEdge => ({
  ...edge,
  data: edge.data ? structuredClone(edge.data) : undefined,
  selected: false,
});

export function createBoardClipboard(
  nodes: CanvasFlowNode[],
  edges: CanvasFlowEdge[],
  selectedNodeIds: string[],
): BoardClipboard | null {
  const included = new Set(selectedNodeIds);
  if (included.size === 0) return null;

  // Выбранный frame копирует всё своё содержимое, даже если дети не выделены явно.
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const node of nodes) {
      if (node.parentId && included.has(node.parentId) && !included.has(node.id)) {
        included.add(node.id);
        expanded = true;
      }
    }
  }

  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const copiedNodes = nodes
    .filter((node) => included.has(node.id))
    .map((node) => {
      const copy = cloneNodeData(node);
      if (copy.parentId && !included.has(copy.parentId)) {
        copy.position = absolutePosition(node, nodesById);
        delete copy.parentId;
        delete copy.extent;
        copy.zIndex = undefined;
      }
      return copy;
    })
    .sort((left, right) => {
      if (!left.parentId && right.parentId) return -1;
      if (left.parentId && !right.parentId) return 1;
      return 0;
    });
  const copiedEdges = edges
    .filter((edge) => included.has(edge.source) && included.has(edge.target))
    .map(cloneEdgeData);

  return copiedNodes.length > 0
    ? { nodes: copiedNodes, edges: copiedEdges }
    : null;
}

type InstantiateOptions = {
  // Номер последнего шага flow на доске: копии шагов встают после него.
  lastFlowOrder?: number;
  createId?: () => string;
};

// Копия развилки ведёт на копии шагов. Если скопировано меньше двух вариантов, это уже не развилка.
const remapFlowData = (
  data: CanvasEdgeData,
  flowOrder: number | undefined,
  edgeIds: Map<string, string>,
  createId: () => string,
): CanvasEdgeData => {
  const next = { ...data };
  if (flowOrder !== undefined) next.flowOrder = flowOrder;
  if (!next.flowBranches) return next;

  const branches = next.flowBranches.flatMap((branch) => {
    const targetEdgeId = edgeIds.get(branch.targetEdgeId);
    return targetEdgeId ? [{ ...branch, id: createId(), targetEdgeId }] : [];
  });
  if (branches.length >= 2) {
    next.flowBranches = branches;
  } else {
    delete next.flowQuestion;
    delete next.flowBranches;
  }
  return next;
};

export function instantiateBoardClipboard(
  clipboard: BoardClipboard,
  offset: { x: number; y: number },
  { lastFlowOrder = 0, createId = newElementId }: InstantiateOptions = {},
): BoardClipboard {
  const nodeIds = new Map(
    clipboard.nodes.map((node) => [node.id, createId()]),
  );
  const nodes = clipboard.nodes.map((node) => {
    const parentId = node.parentId ? nodeIds.get(node.parentId) : undefined;
    return {
      ...cloneNodeData(node),
      id: nodeIds.get(node.id)!,
      ...(parentId ? { parentId } : {}),
      position: parentId
        ? { ...node.position }
        : { x: node.position.x + offset.x, y: node.position.y + offset.y },
      selected: true,
    } as CanvasFlowNode;
  });
  const edgeIds = new Map(
    clipboard.edges.map((edge) => [edge.id, createId()]),
  );
  const flowOrders = new Map(
    clipboard.edges
      .filter((edge) => typeof edge.data?.flowOrder === 'number')
      .sort(
        (left, right) =>
          (left.data?.flowOrder ?? 0) - (right.data?.flowOrder ?? 0),
      )
      .map((edge, index) => [edge.id, lastFlowOrder + index + 1]),
  );
  const edges = clipboard.edges.map((edge) => {
    const copy = cloneEdgeData(edge);
    return {
      ...copy,
      id: edgeIds.get(edge.id)!,
      source: nodeIds.get(edge.source)!,
      target: nodeIds.get(edge.target)!,
      data: copy.data
        ? {
            ...remapFlowData(
              copy.data,
              flowOrders.get(edge.id),
              edgeIds,
              createId,
            ),
            ...(copy.data.waypoints
              ? {
                  waypoints: copy.data.waypoints.map((point) => ({
                    x: point.x + offset.x,
                    y: point.y + offset.y,
                  })),
                }
              : {}),
          }
        : undefined,
    };
  });

  return { nodes, edges };
}
