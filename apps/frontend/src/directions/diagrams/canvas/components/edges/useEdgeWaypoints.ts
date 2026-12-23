// Подмодуль diagrams: Отвечает за точки перегиба связи: создание, перетаскивание, фокус, меню и удаление.

import { useReactFlow } from '@xyflow/react';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useCanvasActions } from '@/directions/diagrams/canvas/context/canvasActionsContext';
import {
  removeWaypointAt,
  snapPointToNeighbors,
  WAYPOINT_SNAP_PX,
} from '@/directions/diagrams/canvas/lib/edgePath';
import type {
  CanvasEdgePoint,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';

// Сдвиг точки от драга, после которого pointerup трактуется как перемещение, а не клик-фокус.
const WAYPOINT_CLICK_SLOP = 3;

type UseEdgeWaypointsOptions = {
  edgeId: string;
  points: CanvasEdgePoint[];
  waypoints: CanvasEdgePoint[];
  showHandles: boolean;
};

export function useEdgeWaypoints({
  edgeId: id,
  points,
  waypoints,
  showHandles,
}: UseEdgeWaypointsOptions) {
  const { screenToFlowPosition, getZoom } = useReactFlow<
    CanvasFlowNode,
    CanvasFlowEdge
  >();
  const { takeSnapshot, updateEdges } = useCanvasActions();
  // Midpoint-маркер создаёт новую точку только после реального drag, а не по клику.
  const draggingSegmentRef = useRef<number | null>(null);
  const segmentPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const segmentNeighborsRef = useRef<[CanvasEdgePoint, CanvasEdgePoint] | null>(
    null,
  );
  const segmentWaypointCreatedRef = useRef(false);
  // Индекс перетаскиваемой точки перегиба (null — ничего не тащим).
  const draggingWaypointRef = useRef<number | null>(null);
  const waypointSnapshotTakenRef = useRef(false);
  // Стартовая точка указателя и факт сдвига — чтобы отличить клик-фокус от перетаскивания точки.
  const waypointPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const waypointMovedRef = useRef(false);
  // Индекс точки перегиба в фокусе (Delete/Backspace удаляет её; null — нет выбора).
  const [focusedWaypoint, setFocusedWaypoint] = useState<number | null>(null);
  const [waypointContextMenu, setWaypointContextMenu] = useState<{
    index: number;
    x: number;
    y: number;
  } | null>(null);

  // Фокус точки имеет смысл только при показанных ручках и валидном индексе.
  useEffect(() => {
    if (!showHandles || focusedWaypoint === null) {
      return;
    }
    if (focusedWaypoint >= waypoints.length) {
      setFocusedWaypoint(null);
    }
  }, [showHandles, focusedWaypoint, waypoints.length]);

  // Снимаем фокус точки, когда ручки спрятались (связь перестала быть выбранной).
  useEffect(() => {
    if (!showHandles) {
      setFocusedWaypoint(null);
      setWaypointContextMenu(null);
    }
  }, [showHandles]);

  // Контекстное меню точки закрывается по взаимодействию вне него, Escape и resize.
  useEffect(() => {
    if (!waypointContextMenu) {
      return;
    }
    const closeMenu = () => setWaypointContextMenu(null);
    const closeMenuOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu();
      }
    };

    window.addEventListener('pointerdown', closeMenu);
    window.addEventListener('keydown', closeMenuOnEscape);
    window.addEventListener('resize', closeMenu);
    return () => {
      window.removeEventListener('pointerdown', closeMenu);
      window.removeEventListener('keydown', closeMenuOnEscape);
      window.removeEventListener('resize', closeMenu);
    };
  }, [waypointContextMenu]);

  // Delete/Backspace при точке в фокусе удаляет её с линии. Перехват в capture-фазе, чтобы
  // опередить глобальный delete React Flow (иначе удалится вся связь).
  useEffect(() => {
    if (focusedWaypoint === null) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') {
        return;
      }
      // Не перехватываем ввод в полях — иначе Backspace в инпуте удалял бы точку.
      const node = event.target as HTMLElement | null;
      if (
        node &&
        (node.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(node.tagName))
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      // React Flow слушает тот же window в capture-фазе. Обычный stopPropagation
      // не блокирует соседний listener и библиотека удаляет выбранный edge целиком.
      event.stopImmediatePropagation();
      takeSnapshot();
      updateWaypoints((current) => removeWaypointAt(current, focusedWaypoint));
      setFocusedWaypoint(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
    // updateWaypoints стабилен по поведению (updateEdges/id); пере-подписка только при смене фокуса.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedWaypoint, takeSnapshot]);

  // Обновляет список точек перегиба текущей связи.
  const updateWaypoints = (
    updater: (current: CanvasEdgePoint[]) => CanvasEdgePoint[],
  ) => {
    updateEdges((edges) =>
      edges.map((edge) =>
        edge.id === id
          ? {
              ...edge,
              data: {
                ...edge.data,
                waypoints: updater(edge.data?.waypoints ?? []),
              },
            }
          : edge,
      ),
    );
  };

  // Удаляет точку перегиба по индексу и снимает фокус.
  const deleteWaypoint = (index: number) => {
    takeSnapshot();
    updateWaypoints((current) => removeWaypointAt(current, index));
    setFocusedWaypoint(null);
  };

  // Перетаскивание точки перегиба по индексу; клик без сдвига — фокус (показ меню удаления).
  const handleWaypointPointerDown =
    (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button === 2) {
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
        setFocusedWaypoint(index);
        setWaypointContextMenu({
          index,
          x: event.clientX,
          y: event.clientY,
        });
        return;
      }
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      event.currentTarget.focus();
      event.currentTarget.setPointerCapture(event.pointerId);
      draggingWaypointRef.current = index;
      waypointSnapshotTakenRef.current = false;
      waypointPointerStartRef.current = { x: event.clientX, y: event.clientY };
      waypointMovedRef.current = false;
      // Меню скрываем на время взаимодействия; вернём на pointerup, если это был клик.
      setFocusedWaypoint(null);
    };

  const handleWaypointPointerMove = (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    const index = draggingWaypointRef.current;
    if (index === null) {
      return;
    }
    const start = waypointPointerStartRef.current;
    if (start && !waypointMovedRef.current) {
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (dx * dx + dy * dy > WAYPOINT_CLICK_SLOP * WAYPOINT_CLICK_SLOP) {
        waypointMovedRef.current = true;
        if (!waypointSnapshotTakenRef.current) {
          takeSnapshot();
          waypointSnapshotTakenRef.current = true;
        }
      }
    }
    // Пока сдвиг в пределах «клика» — не двигаем точку (иначе фокус-клик сбивал бы её на пиксель).
    if (!waypointMovedRef.current) {
      return;
    }
    const position = screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    });
    // Осевой снап к соседним точкам пути; порог в экранных пикселях — делим на zoom.
    const snapped = snapPointToNeighbors(
      position,
      [points[index], points[index + 2]],
      WAYPOINT_SNAP_PX / (getZoom() || 1),
    );
    updateWaypoints((current) =>
      current.map((point, i) => (i === index ? snapped : point)),
    );
  };

  const handleWaypointPointerUp =
    (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) {
        return;
      }
      event.currentTarget.releasePointerCapture(event.pointerId);
      if (draggingWaypointRef.current === index && !waypointMovedRef.current) {
        setFocusedWaypoint(index);
      }
      draggingWaypointRef.current = null;
      waypointSnapshotTakenRef.current = false;
      waypointPointerStartRef.current = null;
      waypointMovedRef.current = false;
    };

  // Двойной клик по точке перегиба удаляет угол.
  const handleWaypointDoubleClick =
    (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      deleteWaypoint(index);
    };

  // Правый клик по точке открывает её меню и не всплывает до меню всей связи.
  const handleWaypointContextMenu =
    (index: number) => (event: ReactMouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      setFocusedWaypoint(index);
      setWaypointContextMenu({
        index,
        x: event.clientX,
        y: event.clientY,
      });
    };

  // Drag midpoint-маркера превращает его в новую точку перегиба. Обычный клик
  // ничего не создаёт, поэтому выбор связи не порождает случайную геометрию.
  const handleSegmentPointerDown =
    (segmentIndex: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      draggingSegmentRef.current = segmentIndex;
      segmentPointerStartRef.current = {
        x: event.clientX,
        y: event.clientY,
      };
      segmentNeighborsRef.current = [
        points[segmentIndex],
        points[segmentIndex + 1],
      ];
      segmentWaypointCreatedRef.current = false;
      window.addEventListener('pointermove', handleSegmentPointerMove);
      window.addEventListener('pointerup', handleSegmentPointerEnd);
      window.addEventListener('pointercancel', handleSegmentPointerEnd);
    };

  const handleSegmentPointerMove = (event: globalThis.PointerEvent) => {
    const segmentIndex = draggingSegmentRef.current;
    const startPointer = segmentPointerStartRef.current;
    const neighbors = segmentNeighborsRef.current;
    if (segmentIndex === null || !startPointer || !neighbors) {
      return;
    }
    const dx = event.clientX - startPointer.x;
    const dy = event.clientY - startPointer.y;
    if (
      !segmentWaypointCreatedRef.current &&
      dx * dx + dy * dy <= WAYPOINT_CLICK_SLOP * WAYPOINT_CLICK_SLOP
    ) {
      return;
    }

    const position = screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    });
    const snapped = snapPointToNeighbors(
      position,
      neighbors,
      WAYPOINT_SNAP_PX / (getZoom() || 1),
    );

    if (!segmentWaypointCreatedRef.current) {
      takeSnapshot();
      segmentWaypointCreatedRef.current = true;
      updateWaypoints((current) => [
        ...current.slice(0, segmentIndex),
        snapped,
        ...current.slice(segmentIndex),
      ]);
      return;
    }
    updateWaypoints((current) =>
      current.map((point, index) => (index === segmentIndex ? snapped : point)),
    );
  };

  const handleSegmentPointerEnd = () => {
    draggingSegmentRef.current = null;
    segmentPointerStartRef.current = null;
    segmentNeighborsRef.current = null;
    segmentWaypointCreatedRef.current = false;
    window.removeEventListener('pointermove', handleSegmentPointerMove);
    window.removeEventListener('pointerup', handleSegmentPointerEnd);
    window.removeEventListener('pointercancel', handleSegmentPointerEnd);
  };

  return {
    focusedWaypoint,
    setFocusedWaypoint,
    waypointContextMenu,
    closeWaypointContextMenu: () => setWaypointContextMenu(null),
    deleteWaypoint,
    handleWaypointPointerDown,
    handleWaypointPointerMove,
    handleWaypointPointerUp,
    handleWaypointDoubleClick,
    handleWaypointContextMenu,
    handleSegmentPointerDown,
  };
}

export type EdgeWaypointControls = ReturnType<typeof useEdgeWaypoints>;
