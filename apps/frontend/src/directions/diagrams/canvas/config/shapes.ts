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
  yellow: 'text-amber-500',
  green: 'text-emerald-600',
  blue: 'text-sky-600',
  pink: 'text-pink-600',
  gray: 'text-slate-600',
};

// Заливка свотча в палитре выбора цвета (тот же ключ цвета).
export const SHAPE_SWATCH: Record<StickyColor, string> = {
  yellow: 'bg-amber-500',
  green: 'bg-emerald-600',
  blue: 'bg-sky-600',
  pink: 'bg-pink-600',
  gray: 'bg-slate-600',
};
