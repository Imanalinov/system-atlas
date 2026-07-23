// Подмодуль diagrams: Чистая геометрия magnetic snapping и групповой компоновки нод.

import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';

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

type SnapAnchor = {
  value: number;
  kind: 'start' | 'center' | 'end';
};

const anchors = (start: number, size: number): SnapAnchor[] => [
  { value: start, kind: 'start' },
  { value: start + size / 2, kind: 'center' },
  { value: start + size, kind: 'end' },
];

const snapPriority = (source: SnapAnchor, target: SnapAnchor) => {
  if (source.kind === 'center' && target.kind === 'center') return 0;
  if (source.kind === target.kind) return 1;
  return 2;
};

export function snapNodePosition(
  nodeId: string,
  position: { x: number; y: number },
  nodes: CanvasFlowNode[],
  threshold = 8,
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

  let bestX: { delta: number; guide: number; priority: number } | undefined;
  let bestY: { delta: number; guide: number; priority: number } | undefined;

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
        const delta = target.value - source.value;
        const priority = snapPriority(source, target);
        if (
          Math.abs(delta) <= threshold &&
          (!bestX ||
            Math.abs(delta) < Math.abs(bestX.delta) - 1 ||
            (Math.abs(delta) <= Math.abs(bestX.delta) + 1 &&
              priority < bestX.priority))
        ) {
          bestX = {
            delta,
            guide: target.value + parentAbsolute.x,
            priority,
          };
        }
      }
    }
    for (const source of movingY) {
      for (const target of candidateY) {
        const delta = target.value - source.value;
        const priority = snapPriority(source, target);
        if (
          Math.abs(delta) <= threshold &&
          (!bestY ||
            Math.abs(delta) < Math.abs(bestY.delta) - 1 ||
            (Math.abs(delta) <= Math.abs(bestY.delta) + 1 &&
              priority < bestY.priority))
        ) {
          bestY = {
            delta,
            guide: target.value + parentAbsolute.y,
            priority,
          };
        }
      }
    }
  }

  return {
    position: {
      x: Math.round(position.x + (bestX?.delta ?? 0)),
      y: Math.round(position.y + (bestY?.delta ?? 0)),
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

const FLOW_COLUMN_GAP = 120;
const FLOW_ROW_GAP = 72;

const arrangeableSelection = (
  nodes: CanvasFlowNode[],
  selectedIds: string[],
) => {
  const ids = new Set(selectedIds);
  const selected = nodes.filter(
    (node) => ids.has(node.id) && node.type !== 'frameNode',
  );
  if (selected.length < 2) return [];
  const parentId = selected[0]?.parentId;
  return selected.every((node) => node.parentId === parentId) ? selected : [];
};

export const canArrangeFlowNodes = (
  nodes: CanvasFlowNode[],
  selectedIds: string[],
) => arrangeableSelection(nodes, selectedIds).length >= 2;

// Небольшой layered layout для MVP: связи задают колонки, ветки внутри колонки идут по вертикали.
export function arrangeFlowNodes(
  nodes: CanvasFlowNode[],
  edges: CanvasFlowEdge[],
  selectedIds: string[],
): CanvasFlowNode[] {
  const selected = arrangeableSelection(nodes, selectedIds);
  if (selected.length < 2) return nodes;
  const ids = new Set(selected.map((node) => node.id));
  const flowEdges = edges.filter(
    (edge) => ids.has(edge.source) && ids.has(edge.target),
  );
  const minX = Math.min(...selected.map((node) => node.position.x));
  const minY = Math.min(...selected.map((node) => node.position.y));
  const maxY = Math.max(
    ...selected.map((node) => node.position.y + nodeSize(node).height),
  );
  const centerY = (minY + maxY) / 2;

  // Без связей даём предсказуемый горизонтальный ряд в текущем визуальном порядке.
  if (flowEdges.length === 0) {
    const sorted = [...selected].sort(
      (left, right) =>
        left.position.x - right.position.x ||
        left.position.y - right.position.y,
    );
    let cursor = minX;
    const positions = new Map<string, { x: number; y: number }>();
    for (const node of sorted) {
      const size = nodeSize(node);
      positions.set(node.id, {
        x: cursor,
        y: centerY - size.height / 2,
      });
      cursor += size.width + FLOW_COLUMN_GAP;
    }
    return nodes.map((node) =>
      positions.has(node.id)
        ? { ...node, position: positions.get(node.id)! }
        : node,
    );
  }

  const indegree = new Map(selected.map((node) => [node.id, 0]));
  const outgoing = new Map(selected.map((node) => [node.id, [] as string[]]));
  for (const edge of flowEdges) {
    outgoing.get(edge.source)?.push(edge.target);
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
  }
  const byCurrentPosition = (leftId: string, rightId: string) => {
    const left = selected.find((node) => node.id === leftId)!;
    const right = selected.find((node) => node.id === rightId)!;
    return (
      left.position.x - right.position.x || left.position.y - right.position.y
    );
  };
  const queue = selected
    .filter((node) => indegree.get(node.id) === 0)
    .map((node) => node.id)
    .sort(byCurrentPosition);
  const depth = new Map(selected.map((node) => [node.id, 0]));
  const processed = new Set<string>();

  while (queue.length > 0) {
    const source = queue.shift()!;
    processed.add(source);
    for (const target of outgoing.get(source) ?? []) {
      depth.set(
        target,
        Math.max(depth.get(target) ?? 0, (depth.get(source) ?? 0) + 1),
      );
      const nextIndegree = (indegree.get(target) ?? 1) - 1;
      indegree.set(target, nextIndegree);
      if (nextIndegree === 0) {
        queue.push(target);
        queue.sort(byCurrentPosition);
      }
    }
  }

  // Циклы (часто request/response между теми же блоками) сохраняют текущий порядок слева направо.
  const cyclic = selected
    .filter((node) => !processed.has(node.id))
    .sort((left, right) => byCurrentPosition(left.id, right.id));
  const deepest = Math.max(0, ...depth.values());
  cyclic.forEach((node, index) => depth.set(node.id, deepest + index));

  const layers = new Map<number, CanvasFlowNode[]>();
  for (const node of selected) {
    const layer = depth.get(node.id) ?? 0;
    layers.set(layer, [...(layers.get(layer) ?? []), node]);
  }
  const layerEntries = [...layers.entries()].sort(
    ([left], [right]) => left - right,
  );
  const positions = new Map<string, { x: number; y: number }>();
  let x = minX;
  for (const [, layerNodes] of layerEntries) {
    layerNodes.sort(
      (left, right) => left.position.y - right.position.y,
    );
    const layerWidth = Math.max(
      ...layerNodes.map((node) => nodeSize(node).width),
    );
    const layerHeight =
      layerNodes.reduce((sum, node) => sum + nodeSize(node).height, 0) +
      FLOW_ROW_GAP * (layerNodes.length - 1);
    let y = centerY - layerHeight / 2;
    for (const node of layerNodes) {
      const size = nodeSize(node);
      positions.set(node.id, {
        x: x + (layerWidth - size.width) / 2,
        y,
      });
      y += size.height + FLOW_ROW_GAP;
    }
    x += layerWidth + FLOW_COLUMN_GAP;
  }

  return nodes.map((node) =>
    positions.has(node.id)
      ? { ...node, position: positions.get(node.id)! }
      : node,
  );
}
