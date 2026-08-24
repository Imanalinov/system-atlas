// Подмодуль diagrams: Отвечает за связь между блоками: линия с точками перегиба и независимая подпись, которую можно тащить вдоль линии.

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  useInternalNode,
  useReactFlow,
  type EdgeProps,
} from '@xyflow/react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { useTheme } from '@/shared/ui/theme-provider';
import type {
  CanvasEdgePoint,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import { useCanvasActions } from '@/directions/diagrams/canvas/context/canvasActionsContext';
import { resolveEdgeColor } from '@/directions/diagrams/canvas/config/edgeColors';
import { sideToPosition } from '@/directions/diagrams/core/model/edgeMarkers';
import {
  autoEdgeSides,
  sideCenter,
  type NodeRect,
} from '@/directions/diagrams/canvas/lib/floatingEdge';
import {
  removeWaypointAt,
  snapPointToNeighbors,
  toRoundedPolyline,
  WAYPOINT_SNAP_PX,
} from '@/directions/diagrams/canvas/lib/edgePath';
import { isEdgeLabelClearOfNodes } from '@/directions/diagrams/canvas/lib/edgeLabelPlacement';

// Сдвиг точки от драга, после которого pointerup трактуется как перемещение, а не клик-фокус.
const WAYPOINT_CLICK_SLOP = 3;

const DEFAULT_LABEL_POSITION = 0.5;
const PROJECTION_SAMPLES = 120;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const midpoint = (a: CanvasEdgePoint, b: CanvasEdgePoint): CanvasEdgePoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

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

export function LabeledEdge({
  id,
  source,
  target,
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
  const { t } = useTranslation('diagrams');
  const { screenToFlowPosition, getZoom } = useReactFlow<
    CanvasFlowNode,
    CanvasFlowEdge
  >();
  const { takeSnapshot, updateEdges } = useCanvasActions();
  // Скрытый путь нужен только для измерений getPointAtLength, видимую линию рисует BaseEdge.
  const measureRef = useRef<SVGPathElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const draggingLabelRef = useRef(false);
  const labelSnapshotTakenRef = useRef(false);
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
  const [labelXY, setLabelXY] = useState<{ x: number; y: number } | null>(null);
  // Инлайн-редактор подписи (открывается дабл-кликом по линии или по подписи).
  const [editingLabel, setEditingLabel] = useState(false);
  const labelEditCommittedRef = useRef(false);

  const waypoints = useMemo(() => data?.waypoints ?? [], [data?.waypoints]);
  const label = data?.label ?? '';
  const labelPosition = clamp01(data?.labelPosition ?? DEFAULT_LABEL_POSITION);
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

  // Новая связь один раз открывает ввод подписи, затем UI-флаг удаляется из канона.
  useEffect(() => {
    if (!editable || !data?.startLabelEditing) {
      return;
    }
    labelEditCommittedRef.current = false;
    setEditingLabel(true);
    updateEdges((edges) =>
      edges.map((edge) =>
        edge.id === id
          ? {
              ...edge,
              data: {
                ...edge.data,
                startLabelEditing: undefined,
              },
            }
          : edge,
      ),
    );
  }, [data?.startLabelEditing, editable, id, updateEdges]);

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
      updateWaypoints((current) =>
        removeWaypointAt(current, focusedWaypoint),
      );
      setFocusedWaypoint(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
    // updateWaypoints стабилен по поведению (updateEdges/id); пере-подписка только при смене фокуса.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedWaypoint, takeSnapshot]);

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

  // Проецируем курсор на ближайшую точку линии и возвращаем долю t в диапазоне 0..1.
  const projectPointerToPath = (
    clientX: number,
    clientY: number,
  ): number | null => {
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

  // Реальный DOM-размер подписи переводим из экранных пикселей в canvas через zoom.
  // Перенос запрещён, если подпись с защитным зазором пересечёт любой конечный блок.
  const isLabelPositionAllowed = (position: number): boolean => {
    const path = measureRef.current;
    const labelElement = labelRef.current;
    if (!path || !labelElement) {
      return true;
    }
    const bounds = labelElement.getBoundingClientRect();
    const point = path.getPointAtLength(position * path.getTotalLength());
    return isEdgeLabelClearOfNodes({
      center: point,
      sizePx: {
        width: bounds.width,
        height: bounds.height,
      },
      zoom: getZoom(),
      nodes: [sourceRect, targetRect],
    });
  };

  const handleLabelPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    draggingLabelRef.current = true;
    labelSnapshotTakenRef.current = false;
    window.addEventListener('pointermove', handleLabelPointerMove);
    window.addEventListener('pointerup', handleLabelPointerEnd);
    window.addEventListener('pointercancel', handleLabelPointerEnd);
  };

  const handleLabelPointerMove = (event: globalThis.PointerEvent) => {
    if (!draggingLabelRef.current) {
      return;
    }
    const nextPosition = projectPointerToPath(event.clientX, event.clientY);
    if (nextPosition === null) {
      return;
    }
    if (!isLabelPositionAllowed(nextPosition)) {
      return;
    }
    if (!labelSnapshotTakenRef.current) {
      takeSnapshot();
      labelSnapshotTakenRef.current = true;
    }
    updateEdges((edges) =>
      edges.map((edge) =>
        edge.id === id
          ? { ...edge, data: { ...edge.data, labelPosition: nextPosition } }
          : edge,
      ),
    );
  };

  const handleLabelPointerEnd = () => {
    draggingLabelRef.current = false;
    labelSnapshotTakenRef.current = false;
    window.removeEventListener('pointermove', handleLabelPointerMove);
    window.removeEventListener('pointerup', handleLabelPointerEnd);
    window.removeEventListener('pointercancel', handleLabelPointerEnd);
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

  // Дабл-клик по линии: подпись переезжает в точку клика и открывается инлайн-редактор.
  // Снимок один на всё редактирование — undo откатывает и позицию, и текст разом.
  const handlePathDoubleClick = (event: ReactMouseEvent<SVGPathElement>) => {
    if (!editable) return;
    const position = projectPointerToPath(event.clientX, event.clientY);
    if (position === null) return;
    event.stopPropagation();
    takeSnapshot();
    const nextPosition = isLabelPositionAllowed(position)
      ? position
      : labelPosition;
    updateEdges((edges) =>
      edges.map((edge) =>
        edge.id === id
          ? { ...edge, data: { ...edge.data, labelPosition: nextPosition } }
          : edge,
      ),
    );
    labelEditCommittedRef.current = false;
    setEditingLabel(true);
  };

  // Дабл-клик по подписи — редактирование на месте (позиция не меняется).
  const handleLabelDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!editable) return;
    event.stopPropagation();
    takeSnapshot();
    labelEditCommittedRef.current = false;
    setEditingLabel(true);
  };

  // Enter/blur фиксируют подпись (пустая строка удаляет её), Esc — отмена без записи.
  const commitLabelEdit = (value: string) => {
    if (labelEditCommittedRef.current) return;
    labelEditCommittedRef.current = true;
    setEditingLabel(false);
    const trimmed = value.trim();
    updateEdges((edges) =>
      edges.map((edge) =>
        edge.id === id
          ? { ...edge, data: { ...edge.data, label: trimmed || undefined } }
          : edge,
      ),
    );
  };

  const handleLabelInputKeyDown = (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === 'Enter') {
      commitLabelEdit(event.currentTarget.value);
    }
    if (event.key === 'Escape') {
      labelEditCommittedRef.current = true;
      setEditingLabel(false);
    }
  };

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
                onPointerDown={handleSegmentPointerDown(segmentIndex)}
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
                focusedWaypoint === index &&
                  'ring-amber-500/40 ring-2',
              )}
              style={{
                transform: `translate(-50%, -50%) translate(${point.x}px, ${point.y}px)`,
                pointerEvents: 'all',
              }}
              onPointerDown={handleWaypointPointerDown(index)}
              onPointerMove={handleWaypointPointerMove}
              onPointerUp={handleWaypointPointerUp(index)}
              onDoubleClick={handleWaypointDoubleClick(index)}
              onContextMenu={handleWaypointContextMenu(index)}
              onFocus={() => setFocusedWaypoint(index)}
            />
          ))}
        </EdgeLabelRenderer>
      ) : null}

      {waypointContextMenu
        ? createPortal(
            <div
              role="menu"
              className="bg-popover text-popover-foreground fixed z-50 min-w-40 overflow-hidden rounded-md border p-1 shadow-md"
              style={{
                left: waypointContextMenu.x,
                top: waypointContextMenu.y,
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
                  deleteWaypoint(waypointContextMenu.index);
                  setWaypointContextMenu(null);
                }}
              >
                <Trash2 className="size-4" />
                {t('editor.delete')}
              </button>
            </div>,
            document.body,
          )
        : null}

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
