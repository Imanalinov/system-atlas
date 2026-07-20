// Подмодуль diagrams: Пунктирный bounding box вокруг группового выбора (>1 ноды) — FigJam-стиль (#18 шаг 3).
// Рендерится внутри React Flow через ViewportPortal, поэтому трекает pan/zoom автоматически.

import { ViewportPortal, useStore } from '@xyflow/react';

type Bounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type SelectionBoundsProps = {
  // id выбранных нод; bbox показывается только для группы (>= 2 нод).
  nodeIds: string[];
};

const boundsEqual = (a: Bounds | null, b: Bounds | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height);

export function SelectionBounds({ nodeIds }: SelectionBoundsProps) {
  // Считаем общий bbox по абсолютным позициям и измеренным размерам нод из internal-стора RF.
  const bounds = useStore((store): Bounds | null => {
    if (nodeIds.length < 2) return null;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let found = 0;

    for (const id of nodeIds) {
      const node = store.nodeLookup.get(id);
      if (!node) continue;
      const { x, y } = node.internals.positionAbsolute;
      const width = node.measured.width ?? 0;
      const height = node.measured.height ?? 0;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + width);
      maxY = Math.max(maxY, y + height);
      found += 1;
    }

    if (found < 2) return null;
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }, boundsEqual);

  if (!bounds) return null;

  return (
    <ViewportPortal>
      <div
        className="border-primary/70 pointer-events-none rounded-sm border border-dashed"
        style={{
          position: 'absolute',
          transform: `translate(${bounds.x}px, ${bounds.y}px)`,
          width: bounds.width,
          height: bounds.height,
        }}
      />
    </ViewportPortal>
  );
}
