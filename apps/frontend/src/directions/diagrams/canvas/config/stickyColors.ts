// Подмодуль diagrams: Отвечает за курируемую палитру цветов стикеров доски (#18 шаг 5): ключ цвета -> tailwind-классы.

import type { StickyColor } from '@/directions/diagrams/core/model/editor';
import { STICKY_COLOR_KEYS } from '@/directions/diagrams/core/model/diagramMetadata';

export { STICKY_COLOR_KEYS };

export const DEFAULT_STICKY_COLOR: StickyColor = 'yellow';

// Пастельные стикеры; значение — самодостаточные классы фона/границы/текста.
export const STICKY_COLORS: Record<StickyColor, string> = {
  yellow: 'bg-canvas-yellow/20 border-canvas-yellow/45 text-canvas-yellow-foreground',
  green: 'bg-canvas-green/20 border-canvas-green/45 text-canvas-green-foreground',
  blue: 'bg-canvas-blue/20 border-canvas-blue/45 text-canvas-blue-foreground',
  pink: 'bg-canvas-pink/20 border-canvas-pink/45 text-canvas-pink-foreground',
  gray: 'bg-canvas-gray/18 border-canvas-gray/35 text-canvas-gray-foreground',
};
