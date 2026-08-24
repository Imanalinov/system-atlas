// Подмодуль diagrams: Хранит курируемую палитру фонов и границ frame-контейнеров.

import type { FrameColor } from '@/directions/diagrams/core/model/editor';

export const FRAME_COLORS: Record<FrameColor, string> = {
  gray: 'border-border bg-muted/25',
  blue: 'border-canvas-blue/40 bg-canvas-blue/5',
  green: 'border-canvas-green/40 bg-canvas-green/5',
  amber: 'border-canvas-yellow/40 bg-canvas-yellow/5',
  violet: 'border-canvas-pink/40 bg-canvas-pink/5',
};
