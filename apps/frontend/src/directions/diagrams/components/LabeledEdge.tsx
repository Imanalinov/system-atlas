// Отвечает за связь между блоками: линия и независимая подпись, которую можно тащить вдоль линии.

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  useReactFlow,
  type EdgeProps,
} from '@xyflow/react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { cn } from '@/shared/lib/utils';
import type { CanvasFlowEdge } from '../types/editor';

const DEFAULT_LABEL_POSITION = 0.5;
const PROJECTION_SAMPLES = 120;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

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
  const { setEdges, screenToFlowPosition } = useReactFlow();
  // Скрытый путь нужен только для измерений getPointAtLength, видимую линию рисует BaseEdge.
  const measureRef = useRef<SVGPathElement>(null);
  const draggingRef = useRef(false);
  const [labelXY, setLabelXY] = useState<{ x: number; y: number } | null>(null);

  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const label = data?.label ?? '';
  const labelPosition = clamp01(data?.labelPosition ?? DEFAULT_LABEL_POSITION);
  const editable = data?.editable ?? true;

  // Подпись живёт отдельно от линии: её точку считаем из доли вдоль пути, а не из центра edge.
  useEffect(() => {
    const path = measureRef.current;
    if (!path) {
      return;
    }
    const point = path.getPointAtLength(labelPosition * path.getTotalLength());
    setLabelXY({ x: point.x, y: point.y });
  }, [edgePath, labelPosition]);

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

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) {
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

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerStart={markerStart} markerEnd={markerEnd} style={style} />
      <path ref={measureRef} d={edgePath} fill="none" stroke="none" />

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
            onPointerDown={editable ? handlePointerDown : undefined}
            onPointerMove={editable ? handlePointerMove : undefined}
            onPointerUp={editable ? handlePointerUp : undefined}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
