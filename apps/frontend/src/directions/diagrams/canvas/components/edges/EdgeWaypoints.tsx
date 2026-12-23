// Подмодуль diagrams: Отвечает за ручки точек перегиба выбранной связи и меню удаления точки.

import { EdgeLabelRenderer } from '@xyflow/react';
import { Trash2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import type { CanvasEdgePoint } from '@/directions/diagrams/core/model/editor';
import type { EdgeWaypointControls } from './useEdgeWaypoints';

const midpoint = (a: CanvasEdgePoint, b: CanvasEdgePoint): CanvasEdgePoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

type EdgeWaypointHandlesProps = {
  points: CanvasEdgePoint[];
  waypoints: CanvasEdgePoint[];
  controls: EdgeWaypointControls;
};

export function EdgeWaypointHandles({
  points,
  waypoints,
  controls,
}: EdgeWaypointHandlesProps) {
  const { t } = useTranslation('diagrams');

  return (
    <EdgeLabelRenderer>
      {/* Неброский midpoint: drag создаёт угол, клик не меняет связь. */}
      {points.slice(0, -1).map((point, segmentIndex) => {
        const mid = midpoint(point, points[segmentIndex + 1]);
        return (
          <button
            key={`add-${segmentIndex}`}
            type="button"
            aria-label={t('editor.edgePoint')}
            title={t('editor.edgePoint')}
            className="border-canvas-yellow bg-background hover:bg-canvas-yellow/25 nodrag nopan absolute size-2 cursor-move rounded-full border shadow-sm transition-colors"
            style={{
              transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y}px)`,
              pointerEvents: 'all',
            }}
            onPointerDown={controls.handleSegmentPointerDown(segmentIndex)}
          />
        );
      })}

      {/* Точки перегиба: drag — перемещение, клик — фокус (меню), double-click — удаление. */}
      {waypoints.map((point, index) => (
        <button
          key={`wp-${index}`}
          type="button"
          aria-label={t('editor.edgePoint')}
          title={t('editor.edgePoint')}
          data-edge-waypoint-index={index}
          className={cn(
            'border-canvas-yellow/50 bg-canvas-yellow nodrag nopan absolute size-2.5 cursor-move rounded-full border shadow-sm',
            controls.focusedWaypoint === index && 'ring-amber-500/40 ring-2',
          )}
          style={{
            transform: `translate(-50%, -50%) translate(${point.x}px, ${point.y}px)`,
            pointerEvents: 'all',
          }}
          onPointerDown={controls.handleWaypointPointerDown(index)}
          onPointerMove={controls.handleWaypointPointerMove}
          onPointerUp={controls.handleWaypointPointerUp(index)}
          onDoubleClick={controls.handleWaypointDoubleClick(index)}
          onContextMenu={controls.handleWaypointContextMenu(index)}
          onFocus={() => controls.setFocusedWaypoint(index)}
        />
      ))}
    </EdgeLabelRenderer>
  );
}

type EdgeWaypointMenuProps = {
  controls: EdgeWaypointControls;
};

export function EdgeWaypointMenu({ controls }: EdgeWaypointMenuProps) {
  const { t } = useTranslation('diagrams');
  const menu = controls.waypointContextMenu;

  if (!menu) {
    return null;
  }

  return createPortal(
    <div
      role="menu"
      className="bg-popover text-popover-foreground fixed z-50 min-w-40 overflow-hidden rounded-md border p-1 shadow-md"
      style={{
        left: menu.x,
        top: menu.y,
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <button
        type="button"
        role="menuitem"
        className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm"
        onClick={(event) => {
          event.stopPropagation();
          controls.deleteWaypoint(menu.index);
          controls.closeWaypointContextMenu();
        }}
      >
        <Trash2 className="size-4" />
        {t('editor.delete')}
      </button>
    </div>,
    document.body,
  );
}
