// Подмодуль diagrams: Отвечает за курируемую палитру цветов стикеров доски (#18 шаг 5): ключ цвета -> tailwind-классы.

import type { StickyColor } from '@/directions/diagrams/core/model/editor';
import { STICKY_COLOR_KEYS } from '@/directions/diagrams/core/model/diagramMetadata';

export { STICKY_COLOR_KEYS };

export const DEFAULT_STICKY_COLOR: StickyColor = 'yellow';

// Пастельные стикеры; значение — самодостаточные классы фона/границы/текста.
export const STICKY_COLORS: Record<StickyColor, string> = {
  yellow: 'bg-amber-200 border-amber-300 text-amber-950',
  green: 'bg-emerald-200 border-emerald-300 text-emerald-950',
  blue: 'bg-sky-200 border-sky-300 text-sky-950',
  pink: 'bg-pink-200 border-pink-300 text-pink-950',
  gray: 'bg-slate-200 border-slate-300 text-slate-950',
};
