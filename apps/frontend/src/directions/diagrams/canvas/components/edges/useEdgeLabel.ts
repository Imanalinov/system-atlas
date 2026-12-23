// Подмодуль diagrams: Отвечает за подпись связи: положение вдоль линии, перетаскивание и правку на месте.

import { useReactFlow } from '@xyflow/react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useCanvasActions } from '@/directions/diagrams/canvas/context/canvasActionsContext';
import { isEdgeLabelClearOfNodes } from '@/directions/diagrams/canvas/lib/edgeLabelPlacement';
import type { NodeRect } from '@/directions/diagrams/canvas/lib/floatingEdge';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';

const DEFAULT_LABEL_POSITION = 0.5;
const PROJECTION_SAMPLES = 120;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

type UseEdgeLabelOptions = {
  edgeId: string;
  data?: CanvasEdgeData;
  edgePath: string;
  editable: boolean;
  sourceRect: NodeRect | null;
  targetRect: NodeRect | null;
};

export function useEdgeLabel({
  edgeId: id,
  data,
  edgePath,
  editable,
  sourceRect,
  targetRect,
}: UseEdgeLabelOptions) {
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
  const [labelXY, setLabelXY] = useState<{ x: number; y: number } | null>(null);
  // Инлайн-редактор подписи (открывается дабл-кликом по линии или по подписи).
  const [editingLabel, setEditingLabel] = useState(false);
  const labelEditCommittedRef = useRef(false);

  const labelPosition = clamp01(data?.labelPosition ?? DEFAULT_LABEL_POSITION);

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

  return {
    measureRef,
    labelRef,
    labelXY,
    editingLabel,
    handleLabelPointerDown,
    handleLabelDoubleClick,
    handleLabelInputKeyDown,
    handlePathDoubleClick,
    commitLabelEdit,
  };
}
