// Хранит допустимые канонические токены metadata диаграммы без визуальных CSS-значений.

import type { EdgeColor, FrameColor, ShapeKind, StickyColor } from './editor';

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

export const DEFAULT_FRAME_COLOR: FrameColor = 'gray';
export const FRAME_DEFAULT_WIDTH = 640;
export const FRAME_DEFAULT_HEIGHT = 360;

export const FRAME_COLOR_KEYS: FrameColor[] = [
  'gray',
  'blue',
  'green',
  'amber',
  'violet',
];

export const SHAPE_KINDS: ShapeKind[] = [
  'rectangle',
  'ellipse',
  'diamond',
  'arrow',
];

export const DEFAULT_SHAPE_KIND: ShapeKind = 'rectangle';
