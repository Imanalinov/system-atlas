// Подмодуль diagrams: Отвечает за форму связи: концы с учётом авто-привязки, точки и готовый SVG-путь.

import {
  getSmoothStepPath,
  useInternalNode,
  type EdgeProps,
} from '@xyflow/react';
import { useMemo } from 'react';
import {
  autoEdgeSides,
  sideCenter,
  type NodeRect,
} from '@/directions/diagrams/canvas/lib/floatingEdge';
import { toRoundedPolyline } from '@/directions/diagrams/canvas/lib/edgePath';
import { sideToPosition } from '@/directions/diagrams/core/model/edgeMarkers';
import type {
  CanvasEdgePoint,
  CanvasFlowEdge,
} from '@/directions/diagrams/core/model/editor';

// Прямоугольник internal-ноды React Flow в координатах полотна (null до измерения).
const internalNodeRect = (
  node: ReturnType<typeof useInternalNode> | undefined,
): NodeRect | null => {
  if (
    !node ||
    typeof node.measured?.width !== 'number' ||
    typeof node.measured?.height !== 'number'
  ) {
    return null;
  }
  return {
    x: node.internals.positionAbsolute.x,
    y: node.internals.positionAbsolute.y,
    width: node.measured.width,
    height: node.measured.height,
  };
};

export function useEdgeGeometry({
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<CanvasFlowEdge>) {
  const waypoints = useMemo(() => data?.waypoints ?? [], [data?.waypoints]);

  // Авто-привязка («магнит»): конец с auto-флагом сам выбирает сторону по взаимному
  // положению блоков; зафиксированный конец берёт координаты хэндла из пропсов.
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  const sourceRect = internalNodeRect(sourceNode);
  const targetRect = internalNodeRect(targetNode);
  const autoSides =
    (data?.sourceAuto || data?.targetAuto) && sourceRect && targetRect
      ? autoEdgeSides(sourceRect, targetRect, waypoints)
      : null;
  const start =
    autoSides && data?.sourceAuto && sourceRect
      ? {
          ...sideCenter(sourceRect, autoSides.source),
          position: sideToPosition(autoSides.source),
        }
      : { x: sourceX, y: sourceY, position: sourcePosition };
  const end =
    autoSides && data?.targetAuto && targetRect
      ? {
          ...sideCenter(targetRect, autoSides.target),
          position: sideToPosition(autoSides.target),
        }
      : { x: targetX, y: targetY, position: targetPosition };

  // Без точек перегиба — привычный smoothstep; с точками — ломаная со скруглёнными углами.
  const edgePath = useMemo(() => {
    if (waypoints.length > 0) {
      return toRoundedPolyline([
        { x: start.x, y: start.y },
        ...waypoints,
        { x: end.x, y: end.y },
      ]);
    }
    const [path] = getSmoothStepPath({
      sourceX: start.x,
      sourceY: start.y,
      sourcePosition: start.position,
      targetX: end.x,
      targetY: end.y,
      targetPosition: end.position,
    });
    return path;
  }, [waypoints, start.x, start.y, start.position, end.x, end.y, end.position]);

  // Точки пути для ручек редактирования: source, точки перегиба, target.
  const points: CanvasEdgePoint[] = [
    { x: start.x, y: start.y },
    ...waypoints,
    { x: end.x, y: end.y },
  ];

  return {
    edgePath,
    points,
    waypoints,
    sourceRect,
    targetRect,
  };
}
