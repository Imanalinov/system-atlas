// Подмодуль diagrams: Отвечает за геометрию пути связи с точками перегиба: ломаная со скруглёнными
// углами и осевой снап точки к соседям (чистые функции, покрыты тестами).

import type { CanvasEdgePoint } from '@/directions/diagrams/core/model/editor';

// Радиус скругления углов ломаной — в тон дефолтному скруглению smoothstep.
export const EDGE_CORNER_RADIUS = 8;

// Порог осевого снапа точки перегиба в экранных пикселях (делится на zoom).
export const WAYPOINT_SNAP_PX = 6;

// Путь M start … end через точки перегиба; каждый угол скругляется квадратичной
// кривой Q, радиус клампится к половине более короткого соседнего сегмента.
export const toRoundedPolyline = (
  points: CanvasEdgePoint[],
  radius: number = EDGE_CORNER_RADIUS,
): string => {
  if (points.length < 2) {
    return '';
  }

  let path = `M ${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const corner = points[i];
    const next = points[i + 1];
    const inLength = Math.hypot(corner.x - prev.x, corner.y - prev.y);
    const outLength = Math.hypot(next.x - corner.x, next.y - corner.y);
    const cornerRadius = Math.min(radius, inLength / 2, outLength / 2);

    if (cornerRadius <= 0) {
      path += ` L ${corner.x},${corner.y}`;
      continue;
    }

    // Точки входа/выхода скругления на соседних сегментах на расстоянии радиуса от угла.
    const entry = {
      x: corner.x - ((corner.x - prev.x) / inLength) * cornerRadius,
      y: corner.y - ((corner.y - prev.y) / inLength) * cornerRadius,
    };
    const exit = {
      x: corner.x + ((next.x - corner.x) / outLength) * cornerRadius,
      y: corner.y + ((next.y - corner.y) / outLength) * cornerRadius,
    };
    path += ` L ${entry.x},${entry.y} Q ${corner.x},${corner.y} ${exit.x},${exit.y}`;
  }

  const last = points[points.length - 1];
  return `${path} L ${last.x},${last.y}`;
};

// Осевой снап: прилипание x/y точки к x/y соседних точек пути в пределах порога
// (по каждой оси выбирается ближайший сосед).
export const snapPointToNeighbors = (
  point: CanvasEdgePoint,
  neighbors: CanvasEdgePoint[],
  threshold: number,
): CanvasEdgePoint => {
  let { x, y } = point;
  let bestDx = threshold;
  let bestDy = threshold;

  for (const neighbor of neighbors) {
    const dx = Math.abs(neighbor.x - point.x);
    if (dx <= bestDx) {
      bestDx = dx;
      x = neighbor.x;
    }
    const dy = Math.abs(neighbor.y - point.y);
    if (dy <= bestDy) {
      bestDy = dy;
      y = neighbor.y;
    }
  }

  return { x, y };
};

// Удаляет только выбранный waypoint. Пустой результат означает возврат связи
// к автоматическому smooth-step пути, а не удаление самой связи.
export const removeWaypointAt = (
  points: CanvasEdgePoint[],
  index: number,
): CanvasEdgePoint[] => points.filter((_, pointIndex) => pointIndex !== index);
