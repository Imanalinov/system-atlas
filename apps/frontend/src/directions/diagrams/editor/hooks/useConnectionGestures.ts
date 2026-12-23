// Подмодуль diagrams: Отвечает за жесты со связями на холсте: дроп на тело блока и перенос конца связи.

import type {
  Edge,
  FinalConnectionState,
  HandleType,
  ReactFlowInstance,
} from '@xyflow/react';
import { useRef, useState, type RefObject } from 'react';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import type { BoardActions } from './useBoardActions';

export type ReconnectingEdge = {
  edgeId: string;
  handleType: HandleType;
  nodeId: string;
  handleId: string | null;
};

const getClientPoint = (event: MouseEvent | TouchEvent) => {
  if ('changedTouches' in event) {
    const touch = event.changedTouches[0];
    return touch ? { x: touch.clientX, y: touch.clientY } : null;
  }

  return { x: event.clientX, y: event.clientY };
};

const getNodeIdAtClientPoint = (
  point: { x: number; y: number },
  sourceNodeId: string,
) => {
  const element = document.elementFromPoint(point.x, point.y);
  const nodeElement = element?.closest<HTMLElement>('.react-flow__node');
  const nodeId = nodeElement?.dataset.id;
  return nodeId && nodeId !== sourceNodeId ? nodeId : null;
};

type UseConnectionGesturesOptions = {
  board: BoardActions;
  editable: boolean;
  rfInstance: RefObject<ReactFlowInstance<
    CanvasFlowNode,
    CanvasFlowEdge
  > | null>;
};

export function useConnectionGestures({
  board,
  editable,
  rfInstance,
}: UseConnectionGesturesOptions) {
  // Реконнект конца существующей связи: onConnectEnd не должен создавать новую связь.
  const reconnectingRef = useRef(false);
  // Конкретный переносимый конец нужен render-слою, чтобы скрыть его в исходной точке.
  const [reconnectingEdge, setReconnectingEdge] =
    useState<ReconnectingEdge | null>(null);

  // Дроп протяжки на тело блока (мимо хэндлов): создаём связь на ближайшую сторону.
  // Штатный дроп на хэндл (isValid) обрабатывает onConnect. Реконнект пропускаем:
  // onConnectEnd в React Flow срабатывает и для него (до onReconnectEnd).
  const handleConnectEnd = (
    event: MouseEvent | TouchEvent,
    connectionState: FinalConnectionState,
  ) => {
    if (!editable || reconnectingRef.current || connectionState.isValid) return;
    const fromNodeId = connectionState.fromNode?.id;
    const instance = rfInstance.current;
    const clientPoint = getClientPoint(event);
    if (!fromNodeId || !clientPoint || !instance) return;

    const targetNodeId = getNodeIdAtClientPoint(clientPoint, fromNodeId);
    if (!targetNodeId) return;

    const dropPoint = instance.screenToFlowPosition(clientPoint);
    board.connectNodesAt(
      fromNodeId,
      connectionState.fromHandle?.id ?? null,
      targetNodeId,
      dropPoint,
    );
  };

  const handleReconnectStart = (
    _event: unknown,
    edge: Edge,
    handleType: HandleType,
  ) => {
    reconnectingRef.current = true;
    setReconnectingEdge({
      edgeId: edge.id,
      handleType,
      nodeId: handleType === 'source' ? edge.source : edge.target,
      handleId:
        handleType === 'source'
          ? (edge.sourceHandle ?? null)
          : (edge.targetHandle ?? null),
    });
  };

  const handleReconnectEnd = () => {
    reconnectingRef.current = false;
    setReconnectingEdge(null);
  };

  return {
    reconnectingEdge,
    handleConnectEnd,
    handleReconnectStart,
    handleReconnectEnd,
  };
}
