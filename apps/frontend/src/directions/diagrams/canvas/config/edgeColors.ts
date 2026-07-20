// Подмодуль diagrams: Отвечает за курируемую палитру цветов линии связи: токен в данных -> конкретный цвет темы.
// Маркерам React Flow цвет нужен строкой (fill в SVG-атрибуте), CSS-переменная там
// ненадёжна, поэтому токен резолвится в конкретный oklch под текущую тему.

import type {
  CanvasFlowEdge,
  EdgeColor,
} from '@/directions/diagrams/core/model/editor';
import { EDGE_COLOR_KEYS } from '@/directions/diagrams/core/model/diagramMetadata';

export { EDGE_COLOR_KEYS };

type ThemeName = 'light' | 'dark';

// Значения согласованы с токенами темы (акцент oklch hue 250): light темнее, dark светлее.
export const EDGE_COLORS: Record<EdgeColor, Record<ThemeName, string>> = {
  blue: { light: 'oklch(0.55 0.16 250)', dark: 'oklch(0.7 0.14 250)' },
  green: { light: 'oklch(0.55 0.14 155)', dark: 'oklch(0.7 0.13 155)' },
  amber: { light: 'oklch(0.65 0.13 80)', dark: 'oklch(0.75 0.13 80)' },
  red: { light: 'oklch(0.55 0.19 25)', dark: 'oklch(0.68 0.16 25)' },
  violet: { light: 'oklch(0.55 0.17 300)', dark: 'oklch(0.7 0.15 300)' },
};

// Токен -> конкретный цвет темы; undefined = дефолтный цвет линии из темы React Flow.
export const resolveEdgeColor = (
  color: EdgeColor | undefined,
  theme: ThemeName,
): string | undefined => (color ? EDGE_COLORS[color][theme] : undefined);

// Маркер с цветом линии; без цвета ключ color убирается целиком: ключ со значением
// undefined затирает дефолтный цвет маркера React Flow — стрелка становится невидимой.
const colorizeMarker = (
  marker: CanvasFlowEdge['markerStart'],
  color: string | undefined,
): CanvasFlowEdge['markerStart'] => {
  if (!marker || typeof marker !== 'object') {
    return marker;
  }
  if (color) {
    return { ...marker, color };
  }
  const uncolored = { ...marker };
  delete uncolored.color;
  return uncolored;
};

// Производный слой рендера: канон хранит токен в edge.data.color, а перед передачей
// в React Flow маркеры подкрашиваются конкретным цветом текущей темы.
export const withEdgeMarkerColors = (
  edge: CanvasFlowEdge,
  theme: ThemeName,
): CanvasFlowEdge => {
  const color = resolveEdgeColor(edge.data?.color, theme);
  return {
    ...edge,
    markerStart: colorizeMarker(edge.markerStart, color),
    markerEnd: colorizeMarker(edge.markerEnd, color),
  };
};
