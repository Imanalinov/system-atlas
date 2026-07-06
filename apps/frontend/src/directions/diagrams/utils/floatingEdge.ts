// Отвечает за геометрию «плавающей» привязки связи: выбор ближайшей стороны блока к точке.

import type { EdgeSide } from './edgeMarkers';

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

// Ближайшая сторона прямоугольника ноды к точке полотна: сравниваем смещения точки
// от центра, нормированные полуразмерами блока (иначе у широких блоков всегда бы
// побеждали left/right).
export const closestSideToPoint = (rect: NodeRect, point: FlowPoint): EdgeSide => {
  const dx = (point.x - (rect.x + rect.width / 2)) / Math.max(rect.width / 2, 1);
  const dy = (point.y - (rect.y + rect.height / 2)) / Math.max(rect.height / 2, 1);
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'bottom' : 'top';
};
