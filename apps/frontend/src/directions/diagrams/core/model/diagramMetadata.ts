// Хранит допустимые канонические токены metadata диаграммы без визуальных CSS-значений.

import type { EdgeColor, ShapeKind, StickyColor } from './editor';

export const STICKY_COLOR_KEYS: StickyColor[] = [
  'yellow',
  'green',
  'blue',
  'pink',
  'gray',
];

export const EDGE_COLOR_KEYS: EdgeColor[] = [
  'blue',
  'green',
  'amber',
  'red',
  'violet',
];

export const SHAPE_KINDS: ShapeKind[] = [
  'rectangle',
  'ellipse',
  'diamond',
  'arrow',
];

export const DEFAULT_SHAPE_KIND: ShapeKind = 'rectangle';
