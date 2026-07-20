// Хранит канонические токены маркеров и сторон связи и их React Flow-представление.

import { MarkerType, Position, type EdgeMarker } from '@xyflow/react';

// Базовый набор маркеров концов стрелки (кастомные SVG-маркеры — в бэклоге).
export type EdgeMarkerKind = 'none' | 'arrow' | 'arrowclosed';

// Сторона блока, к которой привязан конец связи (id хэндла на ноде).
export type EdgeSide = 'top' | 'right' | 'bottom' | 'left';

export const EDGE_MARKER_KINDS: EdgeMarkerKind[] = [
  'none',
  'arrow',
  'arrowclosed',
];

export const EDGE_SIDES: EdgeSide[] = ['top', 'right', 'bottom', 'left'];

// Человекочитаемые подписи для селектов панели свойств.
export const EDGE_MARKER_LABELS: Record<EdgeMarkerKind, string> = {
  none: 'None',
  arrow: 'Arrow',
  arrowclosed: 'Arrow closed',
};

export const EDGE_SIDE_LABELS: Record<EdgeSide, string> = {
  top: 'Top',
  right: 'Right',
  bottom: 'Bottom',
  left: 'Left',
};

// Дефолты новой связи повторяют прежний вид: source справа, target слева, закрытая стрелка на конце.
export const DEFAULT_SOURCE_SIDE: EdgeSide = 'right';
export const DEFAULT_TARGET_SIDE: EdgeSide = 'left';
export const DEFAULT_MARKER_START: EdgeMarkerKind = 'none';
export const DEFAULT_MARKER_END: EdgeMarkerKind = 'arrowclosed';

// Токен маркера -> объект EdgeMarker для React Flow (none = маркера нет).
export const kindToMarker = (kind: EdgeMarkerKind): EdgeMarker | undefined => {
  if (kind === 'arrow') {
    return { type: MarkerType.Arrow };
  }
  if (kind === 'arrowclosed') {
    return { type: MarkerType.ArrowClosed };
  }
  return undefined;
};

// Текущий маркер связи (объект, строка-url или отсутствие) -> токен для UI и сохранения.
export const markerToKind = (
  marker: EdgeMarker | string | undefined,
): EdgeMarkerKind => {
  if (!marker || typeof marker === 'string') {
    return marker ? 'arrowclosed' : 'none';
  }
  if (marker.type === MarkerType.Arrow) {
    return 'arrow';
  }
  if (marker.type === MarkerType.ArrowClosed) {
    return 'arrowclosed';
  }
  return 'none';
};

// id хэндла (сторона) -> Position для размещения точки привязки на ноде.
export const sideToPosition = (side: EdgeSide): Position => {
  switch (side) {
    case 'top':
      return Position.Top;
    case 'bottom':
      return Position.Bottom;
    case 'left':
      return Position.Left;
    case 'right':
    default:
      return Position.Right;
  }
};
