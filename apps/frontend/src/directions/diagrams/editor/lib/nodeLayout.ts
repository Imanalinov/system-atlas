// Подмодуль diagrams: Чистая геометрия magnetic snapping и групповой компоновки нод.

import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';

export type NodeAlignAction =
  | 'left'
  | 'center'
  | 'right'
  | 'top'
  | 'middle'
  | 'bottom';
export type NodeDistributeAxis = 'horizontal' | 'vertical';
export type NodeEqualSize = 'width' | 'height';

export type AlignmentGuide = {
  axis: 'x' | 'y';
  position: number;
};

const nodeSize = (node: CanvasFlowNode) => ({
  width: node.width ?? node.measured?.width ?? 0,
  height: node.height ?? node.measured?.height ?? 0,
});

const absolutePosition = (
  node: CanvasFlowNode,
  nodesById: Map<string, CanvasFlowNode>,
): { x: number; y: number } => {
  const parent = node.parentId ? nodesById.get(node.parentId) : undefined;
  if (!parent) return node.position;
  const origin = absolutePosition(parent, nodesById);
  return { x: origin.x + node.position.x, y: origin.y + node.position.y };
};

const anchors = (start: number, size: number) => [
  start,
  start + size / 2,
  start + size,
];

export function snapNodePosition(
  nodeId: string,
  position: { x: number; y: number },
  nodes: CanvasFlowNode[],
  threshold = 6,
): { position: { x: number; y: number }; guides: AlignmentGuide[] } {
  const moving = nodes.find((node) => node.id === nodeId);
  if (!moving) return { position, guides: [] };

  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const parent = moving.parentId ? nodesById.get(moving.parentId) : undefined;
  const parentAbsolute = parent
    ? absolutePosition(parent, nodesById)
    : { x: 0, y: 0 };
  const size = nodeSize(moving);
  const movingX = anchors(position.x, size.width);
  const movingY = anchors(position.y, size.height);

  let bestX: { delta: number; guide: number } | undefined;
  let bestY: { delta: number; guide: number } | undefined;

  for (const candidate of nodes) {
    if (
      candidate.id === nodeId ||
      candidate.selected ||
      candidate.parentId !== moving.parentId
    )
      continue;
    const candidateSize = nodeSize(candidate);
    const candidateX = anchors(candidate.position.x, candidateSize.width);
    const candidateY = anchors(candidate.position.y, candidateSize.height);

    for (const source of movingX) {
      for (const target of candidateX) {
        const delta = target - source;
        if (
          Math.abs(delta) <= threshold &&
          (!bestX || Math.abs(delta) < Math.abs(bestX.delta))
        ) {
          bestX = { delta, guide: target + parentAbsolute.x };
        }
      }
    }
    for (const source of movingY) {
      for (const target of candidateY) {
        const delta = target - source;
        if (
          Math.abs(delta) <= threshold &&
          (!bestY || Math.abs(delta) < Math.abs(bestY.delta))
        ) {
          bestY = { delta, guide: target + parentAbsolute.y };
        }
      }
    }
  }

  return {
    position: {
      x: position.x + (bestX?.delta ?? 0),
      y: position.y + (bestY?.delta ?? 0),
    },
    guides: [
      ...(bestX ? [{ axis: 'x' as const, position: bestX.guide }] : []),
      ...(bestY ? [{ axis: 'y' as const, position: bestY.guide }] : []),
    ],
  };
}

const selectedInOneContainer = (
  nodes: CanvasFlowNode[],
  selectedIds: string[],
) => {
  const ids = new Set(selectedIds);
  const selected = nodes.filter((node) => ids.has(node.id));
  if (selected.length < 2) return [];
  const parentId = selected[0]?.parentId;
  return selected.every((node) => node.parentId === parentId) ? selected : [];
};

export const canLayoutNodes = (
  nodes: CanvasFlowNode[],
  selectedIds: string[],
  minimum = 2,
) => selectedInOneContainer(nodes, selectedIds).length >= minimum;

export function alignNodes(
  nodes: CanvasFlowNode[],
  selectedIds: string[],
  action: NodeAlignAction,
): CanvasFlowNode[] {
  const selected = selectedInOneContainer(nodes, selectedIds);
  if (selected.length < 2) return nodes;
  const selectedSet = new Set(selectedIds);
  const minX = Math.min(...selected.map((node) => node.position.x));
  const maxX = Math.max(
    ...selected.map((node) => node.position.x + nodeSize(node).width),
  );
  const minY = Math.min(...selected.map((node) => node.position.y));
  const maxY = Math.max(
    ...selected.map((node) => node.position.y + nodeSize(node).height),
  );

  return nodes.map((node) => {
    if (!selectedSet.has(node.id)) return node;
    const size = nodeSize(node);
    const position = { ...node.position };
    if (action === 'left') position.x = minX;
    if (action === 'center') position.x = (minX + maxX - size.width) / 2;
    if (action === 'right') position.x = maxX - size.width;
    if (action === 'top') position.y = minY;
    if (action === 'middle') position.y = (minY + maxY - size.height) / 2;
    if (action === 'bottom') position.y = maxY - size.height;
    return { ...node, position };
  });
}

export function distributeNodes(
  nodes: CanvasFlowNode[],
  selectedIds: string[],
  axis: NodeDistributeAxis,
): CanvasFlowNode[] {
  const selected = selectedInOneContainer(nodes, selectedIds);
  if (selected.length < 3) return nodes;
  const horizontal = axis === 'horizontal';
  const sorted = [...selected].sort(
    (left, right) =>
      (horizontal ? left.position.x : left.position.y) -
      (horizontal ? right.position.x : right.position.y),
  );
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last) return nodes;
  const start = horizontal ? first.position.x : first.position.y;
  const end =
    (horizontal ? last.position.x : last.position.y) +
    (horizontal ? nodeSize(last).width : nodeSize(last).height);
  const totalSize = sorted.reduce(
    (sum, node) =>
      sum + (horizontal ? nodeSize(node).width : nodeSize(node).height),
    0,
  );
  const gap = (end - start - totalSize) / (sorted.length - 1);
  let cursor = start;
  const positions = new Map<string, number>();
  for (const node of sorted) {
    positions.set(node.id, cursor);
    cursor +=
      (horizontal ? nodeSize(node).width : nodeSize(node).height) + gap;
  }

  return nodes.map((node) => {
    const next = positions.get(node.id);
    if (next === undefined) return node;
    return {
      ...node,
      position: horizontal
        ? { ...node.position, x: next }
        : { ...node.position, y: next },
    };
  });
}

export function equalizeNodeSizes(
  nodes: CanvasFlowNode[],
  selectedIds: string[],
  dimension: NodeEqualSize,
): CanvasFlowNode[] {
  const selected = selectedInOneContainer(nodes, selectedIds);
  if (selected.length < 2) return nodes;
  const selectedSet = new Set(selectedIds);
  const target = Math.max(
    ...selected.map((node) =>
      dimension === 'width' ? nodeSize(node).width : nodeSize(node).height,
    ),
  );
  if (target <= 0) return nodes;
  return nodes.map((node) =>
    selectedSet.has(node.id) ? { ...node, [dimension]: target } : node,
  ) as CanvasFlowNode[];
}
