// Подмодуль diagrams: Отвечает за генерацию снапшот-тамбнейла диаграммы (data URL PNG) из текущего React Flow viewport.

import { getNodesBounds, getViewportForBounds, type Node } from '@xyflow/react';
import { toPng } from 'html-to-image';

const PREVIEW_WIDTH = 400;
const PREVIEW_HEIGHT = 300;
const PREVIEW_MIN_ZOOM = 0.2;
const PREVIEW_MAX_ZOOM = 2;
const PREVIEW_PADDING = 0.12;

// Снимает текущие ноды в PNG-тамбнейл фиксированного размера с fitView по границам нод.
// Возвращает undefined, если снимать нечего или генерация не удалась (save не должен падать из-за preview).
export async function captureDiagramPreview(
  nodes: Node[],
): Promise<string | undefined> {
  if (!nodes.length) {
    return undefined;
  }

  const viewportEl = document.querySelector<HTMLElement>(
    '.react-flow__viewport',
  );
  if (!viewportEl) {
    return undefined;
  }

  const bounds = getNodesBounds(nodes);
  const viewport = getViewportForBounds(
    bounds,
    PREVIEW_WIDTH,
    PREVIEW_HEIGHT,
    PREVIEW_MIN_ZOOM,
    PREVIEW_MAX_ZOOM,
    PREVIEW_PADDING,
  );

  try {
    return await toPng(viewportEl, {
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      pixelRatio: 1,
      style: {
        width: `${PREVIEW_WIDTH}px`,
        height: `${PREVIEW_HEIGHT}px`,
        transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
      },
    });
  } catch {
    return undefined;
  }
}
