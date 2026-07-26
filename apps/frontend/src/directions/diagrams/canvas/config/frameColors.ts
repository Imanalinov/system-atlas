// Подмодуль diagrams: Хранит курируемую палитру фонов и границ frame-контейнеров.

import type { FrameColor } from '@/directions/diagrams/core/model/editor';

export const FRAME_COLORS: Record<FrameColor, string> = {
  gray: 'border-border bg-muted/25',
  blue: 'border-blue-500/40 bg-blue-500/5',
  green: 'border-emerald-500/40 bg-emerald-500/5',
  amber: 'border-amber-500/40 bg-amber-500/5',
  violet: 'border-violet-500/40 bg-violet-500/5',
};
