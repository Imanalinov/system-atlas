// Подмодуль diagrams: Отвечает за геометрию «плавающей» привязки связи: выбор ближайшей стороны блока,
// центры сторон и авто-стороны концов связи (FigJam-подобный «магнит»).

import type { EdgeSide } from '@/directions/diagrams/core/model/edgeMarkers';

export type NodeRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FlowPoint = {
  x: number;
  y: number;
};

// Минимальная проекция ноды доски для расчёта прямоугольника (store и internal-нода React Flow).
export type NodeLike = {
  position: FlowPoint;
  measured?: { width?: number; height?: number };
  width?: number;
  height?: number;
};

// Прямоугольник ноды в координатах полотна; null, пока нода не измерена.
export const nodeToRect = (node: NodeLike): NodeRect | null => {
  const width = node.measured?.width ?? node.width;
  const height = node.measured?.height ?? node.height;
  if (typeof width !== 'number' || typeof height !== 'number') {
    return null;
  }
  return { x: node.position.x, y: node.position.y, width, height };
};

export const rectCenter = (rect: NodeRect): FlowPoint => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

export const rectContainsPoint = (rect: NodeRect, point: FlowPoint): boolean =>
  point.x >= rect.x &&
  point.x <= rect.x + rect.width &&
  point.y >= rect.y &&
  point.y <= rect.y + rect.height;

export const findNodeAtPoint = <TNode extends NodeLike & { id: string }>(
  nodes: TNode[],
  point: FlowPoint,
  excludeNodeId?: string,
): TNode | undefined =>
  nodes.find((node) => {
    if (node.id === excludeNodeId) return false;
    const rect = nodeToRect(node);
    return rect ? rectContainsPoint(rect, point) : false;
  });

// Центр стороны прямоугольника — точка, где живёт хэндл этой стороны.
export const sideCenter = (rect: NodeRect, side: EdgeSide): FlowPoint => {
  switch (side) {
    case 'top':
      return { x: rect.x + rect.width / 2, y: rect.y };
    case 'bottom':
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height };
    case 'left':
      return { x: rect.x, y: rect.y + rect.height / 2 };
    case 'right':
    default:
      return { x: rect.x + rect.width, y: rect.y + rect.height / 2 };
  }
};

// Ближайшая сторона прямоугольника ноды к точке полотна: сравниваем смещения точки
// от центра, нормированные полуразмерами блока (иначе у широких блоков всегда бы
// побеждали left/right).
export const closestSideToPoint = (
  rect: NodeRect,
  point: FlowPoint,
): EdgeSide => {
  const dx =
    (point.x - (rect.x + rect.width / 2)) / Math.max(rect.width / 2, 1);
  const dy =
    (point.y - (rect.y + rect.height / 2)) / Math.max(rect.height / 2, 1);
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'bottom' : 'top';
};

// Авто-стороны концов связи: каждый конец тянется к соседней точке пути —
// первому/последнему waypoint, а без точек перегиба — к центру противоположной ноды.
export const autoEdgeSides = (
  sourceRect: NodeRect,
  targetRect: NodeRect,
  waypoints: FlowPoint[] = [],
): { source: EdgeSide; target: EdgeSide } => ({
  source: closestSideToPoint(
    sourceRect,
    waypoints[0] ?? rectCenter(targetRect),
  ),
  target: closestSideToPoint(
    targetRect,
    waypoints[waypoints.length - 1] ?? rectCenter(sourceRect),
  ),
});
