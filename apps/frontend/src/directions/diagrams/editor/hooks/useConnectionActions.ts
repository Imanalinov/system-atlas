// Подмодуль diagrams: Отвечает за действия со связями: создание, реконнект, направление, привязка и свойства.

import {
  addEdge,
  reconnectEdge,
  type Connection,
  type Edge,
} from '@xyflow/react';
import { useCallback } from 'react';
import {
  autoEdgeSides,
  closestSideToPoint,
  nodeToRect,
  type FlowPoint,
} from '@/directions/diagrams/canvas/lib/floatingEdge';
import { newElementId } from '@/directions/diagrams/core/lib/id';
import {
  DEFAULT_MARKER_END,
  DEFAULT_SOURCE_SIDE,
  DEFAULT_TARGET_SIDE,
  kindToMarker,
} from '@/directions/diagrams/core/model/edgeMarkers';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
} from '@/directions/diagrams/core/model/editor';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import type { BoardSelection } from './useBoardSelection';

export function useConnectionActions(selection: BoardSelection) {
  const { nodes, edges, selectedEdge, selectedEdgeId } = selection;
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const setSelection = useEditorStore((state) => state.setSelection);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);

  const onConnect = useCallback(
    (connection: Connection) => {
      const edgeId = newElementId();
      takeSnapshot();
      setNodes((current) =>
        current.map((node) =>
          node.selected ? { ...node, selected: false } : node,
        ),
      );
      setEdges((current) =>
        addEdge<CanvasFlowEdge>(
          {
            ...connection,
            // Стабильный UUID: backend сохраняет id связи как есть (без ремапа).
            id: edgeId,
            type: 'labeled',
            selected: true,
            // Новая связь сразу предлагает подпись. Оба конца остаются в авто-привязке
            // («магнит»); хэндлы из connection — только фолбэк-якорь.
            data: {
              labelPosition: 0.5,
              editable: true,
              sourceAuto: true,
              targetAuto: true,
              startLabelEditing: true,
            },
            markerEnd: kindToMarker(DEFAULT_MARKER_END),
          },
          current.map((edge) =>
            edge.selected ? { ...edge, selected: false } : edge,
          ),
        ),
      );
      setSelection([], [edgeId]);
    },
    [setEdges, setNodes, setSelection, takeSnapshot],
  );

  // Дроп протяжки на тело блока (мимо хэндла): связь на ближайшую к точке дропа сторону.
  const connectNodesAt = (
    sourceId: string,
    sourceHandle: string | null,
    targetId: string,
    dropPoint: FlowPoint,
  ) => {
    const target = nodes.find((node) => node.id === targetId);
    const targetRect = target ? nodeToRect(target) : null;
    onConnect({
      source: sourceId,
      sourceHandle,
      target: targetId,
      targetHandle: targetRect
        ? closestSideToPoint(targetRect, dropPoint)
        : DEFAULT_TARGET_SIDE,
    });
  };

  // Реконнект: перетаскивание конца связи на другой хэндл/сторону/ноду без удаления связи.
  // Перетащенный конец фиксируется на выбранной стороне (auto-флаг снимается);
  // id связи сохраняем — backend и undo-история опираются на стабильные id.
  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      const sourceMoved =
        oldEdge.source !== newConnection.source ||
        (oldEdge.sourceHandle ?? null) !== (newConnection.sourceHandle ?? null);
      const targetMoved =
        oldEdge.target !== newConnection.target ||
        (oldEdge.targetHandle ?? null) !== (newConnection.targetHandle ?? null);

      takeSnapshot();
      setEdges((current) =>
        reconnectEdge(oldEdge as CanvasFlowEdge, newConnection, current, {
          shouldReplaceId: false,
        }).map((edge) =>
          edge.id === oldEdge.id
            ? {
                ...edge,
                data: {
                  ...edge.data,
                  ...(sourceMoved ? { sourceAuto: false } : {}),
                  ...(targetMoved ? { targetAuto: false } : {}),
                },
              }
            : edge,
        ),
      );
    },
    [setEdges, takeSnapshot],
  );

  const updateSelectedEdgeLabel = (label: string) => {
    if (!selectedEdgeId) return;
    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdgeId
          ? { ...edge, data: { ...edge.data, label } }
          : edge,
      ),
    );
  };

  // Точечный патч выбранной связи (сторона привязки, маркеры) — дискретное действие.
  const patchSelectedEdge = (patch: Partial<CanvasFlowEdge>) => {
    if (!selectedEdgeId || selectedEdge?.data?.locked) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdgeId ? { ...edge, ...patch } : edge,
      ),
    );
  };

  // Точечный патч data выбранной связи (стиль линии, цвет) — дискретное действие.
  const patchSelectedEdgeData = (patch: Partial<CanvasEdgeData>) => {
    if (!selectedEdgeId || selectedEdge?.data?.locked) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdgeId
          ? { ...edge, data: { ...edge.data, ...patch } }
          : edge,
      ),
    );
  };

  // Меняет местами начало и конец связи: узлы, стороны привязки, auto-флаги и маркеры.
  const swapEdgeDirection = (edgeId: string) => {
    if (edges.find((edge) => edge.id === edgeId)?.data?.locked) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              source: edge.target,
              target: edge.source,
              sourceHandle: edge.targetHandle ?? DEFAULT_TARGET_SIDE,
              targetHandle: edge.sourceHandle ?? DEFAULT_SOURCE_SIDE,
              markerStart: edge.markerEnd,
              markerEnd: edge.markerStart,
              data: {
                ...edge.data,
                sourceAuto: edge.data?.targetAuto,
                targetAuto: edge.data?.sourceAuto,
              },
            }
          : edge,
      ),
    );
  };

  const swapSelectedEdgeDirection = () => {
    if (!selectedEdgeId) return;
    swapEdgeDirection(selectedEdgeId);
  };

  // Тогл авто-привязки выбранной связи: включение делает оба конца «магнитными»,
  // выключение фиксирует текущие вычисленные стороны в sourceHandle/targetHandle.
  const setSelectedEdgeAutoAttach = (enabled: boolean) => {
    if (!selectedEdge || selectedEdge.data?.locked) return;
    takeSnapshot();

    if (enabled) {
      setEdges((current) =>
        current.map((edge) =>
          edge.id === selectedEdge.id
            ? {
                ...edge,
                data: { ...edge.data, sourceAuto: true, targetAuto: true },
              }
            : edge,
        ),
      );
      return;
    }

    const sourceNode = nodes.find((node) => node.id === selectedEdge.source);
    const targetNode = nodes.find((node) => node.id === selectedEdge.target);
    const sourceRect = sourceNode ? nodeToRect(sourceNode) : null;
    const targetRect = targetNode ? nodeToRect(targetNode) : null;
    const sides =
      sourceRect && targetRect
        ? autoEdgeSides(
            sourceRect,
            targetRect,
            selectedEdge.data?.waypoints ?? [],
          )
        : null;

    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdge.id
          ? {
              ...edge,
              sourceHandle:
                edge.data?.sourceAuto && sides
                  ? sides.source
                  : edge.sourceHandle,
              targetHandle:
                edge.data?.targetAuto && sides
                  ? sides.target
                  : edge.targetHandle,
              data: { ...edge.data, sourceAuto: false, targetAuto: false },
            }
          : edge,
      ),
    );
  };

  return {
    onConnect,
    connectNodesAt,
    onReconnect,
    updateSelectedEdgeLabel,
    patchSelectedEdge,
    patchSelectedEdgeData,
    swapEdgeDirection,
    swapSelectedEdgeDirection,
    setSelectedEdgeAutoAttach,
  };
}
