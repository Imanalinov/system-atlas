// Отвечает за связь между блоками: линия с точками перегиба и независимая подпись, которую можно тащить вдоль линии.

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  useReactFlow,
  type EdgeProps,
} from '@xyflow/react';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { cn } from '@/shared/lib/utils';
import type { CanvasEdgePoint, CanvasFlowEdge, CanvasFlowNode } from '../types/editor';

const DEFAULT_LABEL_POSITION = 0.5;
const PROJECTION_SAMPLES = 120;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const midpoint = (a: CanvasEdgePoint, b: CanvasEdgePoint): CanvasEdgePoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

// Ломаная M source L wp1 L ... L target по списку точек.
const toPolyline = (points: CanvasEdgePoint[]): string =>
  points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x},${point.y}`).join(' ');

export function LabeledEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerStart,
  markerEnd,
  style,
  data,
  selected,
}: EdgeProps<CanvasFlowEdge>) {
  const { setEdges, screenToFlowPosition } = useReactFlow<CanvasFlowNode, CanvasFlowEdge>();
  // Скрытый путь нужен только для измерений getPointAtLength, видимую линию рисует BaseEdge.
  const measureRef = useRef<SVGPathElement>(null);
  const draggingLabelRef = useRef(false);
  // Индекс перетаскиваемой точки перегиба (null — ничего не тащим).
  const draggingWaypointRef = useRef<number | null>(null);
  const [labelXY, setLabelXY] = useState<{ x: number; y: number } | null>(null);

  const waypoints = useMemo(() => data?.waypoints ?? [], [data?.waypoints]);
  const label = data?.label ?? '';
  const labelPosition = clamp01(data?.labelPosition ?? DEFAULT_LABEL_POSITION);
  const editable = data?.editable ?? true;
  const showHandles = Boolean(selected && editable);

  // Без точек перегиба — привычный smoothstep; с точками — ломаная через них.
  const edgePath = useMemo(() => {
    if (waypoints.length > 0) {
      return toPolyline([
        { x: sourceX, y: sourceY },
        ...waypoints,
        { x: targetX, y: targetY },
      ]);
    }
    const [path] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
    });
    return path;
  }, [waypoints, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition]);

  // Точки пути для ручек редактирования: source, точки перегиба, target.
  const points: CanvasEdgePoint[] = [
    { x: sourceX, y: sourceY },
    ...waypoints,
    { x: targetX, y: targetY },
  ];

  // Подпись живёт отдельно от линии: её точку считаем из доли вдоль пути, а не из центра edge.
  useEffect(() => {
    const path = measureRef.current;
    if (!path) {
      return;
    }
    const point = path.getPointAtLength(labelPosition * path.getTotalLength());
    setLabelXY({ x: point.x, y: point.y });
  }, [edgePath, labelPosition]);

  // Обновляет список точек перегиба текущей связи.
  const updateWaypoints = (updater: (current: CanvasEdgePoint[]) => CanvasEdgePoint[]) => {
    setEdges((edges) =>
      edges.map((edge) =>
        edge.id === id
          ? { ...edge, data: { ...edge.data, waypoints: updater(edge.data?.waypoints ?? []) } }
          : edge,
      ),
    );
  };

  // Проецируем курсор на ближайшую точку линии и возвращаем долю t в диапазоне 0..1.
  const projectPointerToPath = (clientX: number, clientY: number): number | null => {
    const path = measureRef.current;
    if (!path) {
      return null;
    }
    const cursor = screenToFlowPosition({ x: clientX, y: clientY });
    const totalLength = path.getTotalLength();

    let bestT = labelPosition;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i <= PROJECTION_SAMPLES; i += 1) {
      const t = i / PROJECTION_SAMPLES;
      const point = path.getPointAtLength(t * totalLength);
      const dx = point.x - cursor.x;
      const dy = point.y - cursor.y;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestT = t;
      }
    }
    return bestT;
  };

  const handleLabelPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingLabelRef.current = true;
  };

  const handleLabelPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingLabelRef.current) {
      return;
    }
    const nextPosition = projectPointerToPath(event.clientX, event.clientY);
    if (nextPosition === null) {
      return;
    }
    setEdges((edges) =>
      edges.map((edge) =>
        edge.id === id
          ? { ...edge, data: { ...edge.data, labelPosition: nextPosition } }
          : edge,
      ),
    );
  };

  const handleLabelPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    draggingLabelRef.current = false;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  // Перетаскивание точки перегиба по индексу.
  const handleWaypointPointerDown =
    (index: number) => (event: PointerEvent<HTMLDivElement>) => {
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      draggingWaypointRef.current = index;
    };

  const handleWaypointPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const index = draggingWaypointRef.current;
    if (index === null) {
      return;
    }
    const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    updateWaypoints((current) =>
      current.map((point, i) => (i === index ? position : point)),
    );
  };

  const handleWaypointPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    draggingWaypointRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  // Двойной клик по точке перегиба удаляет угол.
  const handleWaypointDoubleClick =
    (index: number) => (event: PointerEvent<HTMLDivElement>) => {
      event.stopPropagation();
      updateWaypoints((current) => current.filter((_, i) => i !== index));
    };

  // Клик по «+» на середине сегмента добавляет точку перегиба в этот сегмент.
  const handleAddWaypoint =
    (segmentIndex: number, at: CanvasEdgePoint) => (event: PointerEvent<HTMLElement>) => {
      event.stopPropagation();
      updateWaypoints((current) => [
        ...current.slice(0, segmentIndex),
        at,
        ...current.slice(segmentIndex),
      ]);
    };

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerStart={markerStart}
        markerEnd={markerEnd}
        style={style}
      />
      <path ref={measureRef} d={edgePath} fill="none" stroke="none" />

      {showHandles ? (
        <EdgeLabelRenderer>
          {/* Кнопки «+» на середине каждого сегмента — добавляют угол. */}
          {points.slice(0, -1).map((point, segmentIndex) => {
            const mid = midpoint(point, points[segmentIndex + 1]);
            return (
              <button
                key={`add-${segmentIndex}`}
                type="button"
                className="border-primary text-primary bg-background hover:bg-primary hover:text-primary-foreground nodrag nopan absolute flex size-4 items-center justify-center rounded-full border text-[10px] leading-none transition-colors"
                style={{
                  transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y}px)`,
                  pointerEvents: 'all',
                }}
                onPointerDown={handleAddWaypoint(segmentIndex, mid)}
              >
                +
              </button>
            );
          })}

          {/* Точки перегиба: drag — перемещение, double-click — удаление. */}
          {waypoints.map((point, index) => (
            <div
              key={`wp-${index}`}
              className="border-primary bg-background nodrag nopan absolute size-2.5 cursor-move rounded-full border"
              style={{
                transform: `translate(-50%, -50%) translate(${point.x}px, ${point.y}px)`,
                pointerEvents: 'all',
              }}
              onPointerDown={handleWaypointPointerDown(index)}
              onPointerMove={handleWaypointPointerMove}
              onPointerUp={handleWaypointPointerUp}
              onDoubleClick={handleWaypointDoubleClick(index)}
            />
          ))}
        </EdgeLabelRenderer>
      ) : null}

      {label && labelXY ? (
        <EdgeLabelRenderer>
          <div
            className={cn(
              'bg-background text-foreground nodrag nopan absolute rounded-md border px-1.5 py-0.5 text-xs select-none',
              editable ? 'cursor-move' : 'cursor-default',
              selected && 'ring-primary ring-1',
            )}
            style={{
              transform: `translate(-50%, -50%) translate(${labelXY.x}px, ${labelXY.y}px)`,
              pointerEvents: 'all',
            }}
            onPointerDown={editable ? handleLabelPointerDown : undefined}
            onPointerMove={editable ? handleLabelPointerMove : undefined}
            onPointerUp={editable ? handleLabelPointerUp : undefined}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
