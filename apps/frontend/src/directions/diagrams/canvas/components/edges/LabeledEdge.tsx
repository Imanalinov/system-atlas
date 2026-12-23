// Подмодуль diagrams: Отвечает за связь между блоками: линия с точками перегиба и независимая подпись, которую можно тащить вдоль линии.
// Форма, подпись и точки перегиба вынесены в соседние хуки; здесь только отрисовка.

import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { useTheme } from '@/shared/ui/theme-provider';
import { resolveEdgeColor } from '@/directions/diagrams/canvas/config/edgeColors';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';
import { EdgeWaypointHandles, EdgeWaypointMenu } from './EdgeWaypoints';
import { useEdgeGeometry } from './useEdgeGeometry';
import { useEdgeLabel } from './useEdgeLabel';
import { useEdgeWaypoints } from './useEdgeWaypoints';

export function LabeledEdge(props: EdgeProps<CanvasFlowEdge>) {
  const { id, markerStart, markerEnd, style, data, selected } = props;
  const { t } = useTranslation('diagrams');

  const label = data?.label ?? '';
  const editable = (data?.editable ?? true) && !data?.locked;
  const showHandles = Boolean(selected && editable);

  // Стиль линии: цвет из курируемой палитры (конкретное значение темы) и пунктир.
  const { resolvedTheme } = useTheme();
  const strokeColor = resolveEdgeColor(data?.color, resolvedTheme);
  const lineStyle = useMemo(
    () => ({
      ...style,
      ...(strokeColor ? { stroke: strokeColor } : {}),
      ...(data?.lineStyle === 'dashed' ? { strokeDasharray: '7 5' } : {}),
    }),
    [style, strokeColor, data?.lineStyle],
  );

  const { edgePath, points, waypoints, sourceRect, targetRect } =
    useEdgeGeometry(props);
  const waypointControls = useEdgeWaypoints({
    edgeId: id,
    points,
    waypoints,
    showHandles,
  });
  const {
    measureRef,
    labelRef,
    labelXY,
    editingLabel,
    handleLabelPointerDown,
    handleLabelDoubleClick,
    handleLabelInputKeyDown,
    handlePathDoubleClick,
    commitLabelEdit,
  } = useEdgeLabel({
    edgeId: id,
    data,
    edgePath,
    editable,
    sourceRect,
    targetRect,
  });

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerStart={markerStart}
        markerEnd={markerEnd}
        style={lineStyle}
      />
      <path ref={measureRef} d={edgePath} fill="none" stroke="none" />
      {/* Широкий невидимый путь: ловит дабл-клик по линии для инлайн-подписи. */}
      {editable ? (
        <path
          d={edgePath}
          fill="none"
          stroke="transparent"
          strokeWidth={16}
          style={{ pointerEvents: 'stroke' }}
          onDoubleClick={handlePathDoubleClick}
        />
      ) : null}

      {showHandles ? (
        <EdgeWaypointHandles
          points={points}
          waypoints={waypoints}
          controls={waypointControls}
        />
      ) : null}
      <EdgeWaypointMenu controls={waypointControls} />

      {label && labelXY && !editingLabel ? (
        <EdgeLabelRenderer>
          <div
            ref={labelRef}
            className={cn(
              'bg-background text-foreground nodrag nopan absolute rounded-md border px-1.5 py-0.5 text-xs select-none',
              editable ? 'cursor-move' : 'cursor-default',
              selected && 'ring-primary ring-1',
              data?.playbackState === 'active' &&
                'border-primary ring-primary/30 ring-2',
              data?.playbackState === 'dimmed' &&
                'pointer-events-none opacity-20',
            )}
            style={{
              transform: `translate(-50%, -50%) translate(${labelXY.x}px, ${labelXY.y}px)`,
              pointerEvents: 'all',
              touchAction: 'none',
            }}
            onPointerDown={editable ? handleLabelPointerDown : undefined}
            onDoubleClick={editable ? handleLabelDoubleClick : undefined}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}

      {/* Инлайн-редактор подписи в точке подписи на линии. */}
      {editingLabel && labelXY ? (
        <EdgeLabelRenderer>
          <input
            autoFocus
            defaultValue={label}
            aria-label={t('editor.arrowLabel')}
            className="bg-background text-foreground ring-primary nodrag nopan absolute w-32 rounded-md border px-1.5 py-0.5 text-xs ring-1 outline-none"
            style={{
              transform: `translate(-50%, -50%) translate(${labelXY.x}px, ${labelXY.y}px)`,
              pointerEvents: 'all',
            }}
            onPointerDown={(event) => event.stopPropagation()}
            onKeyDown={handleLabelInputKeyDown}
            onBlur={(event) => commitLabelEdit(event.currentTarget.value)}
          />
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
