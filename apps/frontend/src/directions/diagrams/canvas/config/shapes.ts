// Подмодуль diagrams: Отвечает за реестр геометрических фигур доски и их цветов (#18 шаг 6).

import type { StickyColor } from '@/directions/diagrams/core/model/editor';
import {
  DEFAULT_SHAPE_KIND,
  SHAPE_KINDS,
} from '@/directions/diagrams/core/model/diagramMetadata';

export { DEFAULT_SHAPE_KIND, SHAPE_KINDS };

export const DEFAULT_SHAPE_COLOR: StickyColor = 'gray';

// Размер по умолчанию при расстановке фигуры.
export const SHAPE_DEFAULT_WIDTH = 160;
export const SHAPE_DEFAULT_HEIGHT = 100;

// Цвет обводки фигуры: text-* класс задаёт currentColor для SVG stroke.
export const SHAPE_STROKE: Record<StickyColor, string> = {
  yellow: 'text-canvas-yellow',
  green: 'text-canvas-green',
  blue: 'text-canvas-blue',
  pink: 'text-canvas-pink',
  gray: 'text-canvas-gray',
};

// Заливка свотча в палитре выбора цвета (тот же ключ цвета).
export const SHAPE_SWATCH: Record<StickyColor, string> = {
  yellow: 'bg-canvas-yellow',
  green: 'bg-canvas-green',
  blue: 'bg-canvas-blue',
  pink: 'bg-canvas-pink',
  gray: 'bg-canvas-gray',
};
