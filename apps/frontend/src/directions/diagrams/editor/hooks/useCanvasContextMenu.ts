// Подмодуль diagrams: Отвечает за контекстное меню холста: открытие на блоке или связи и действия его пунктов.

import { useMemo, useState, type MouseEvent as ReactMouseEvent } from 'react';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import type { CanvasContextMenu } from '@/directions/diagrams/editor/components/CanvasContextMenuOverlay';
import { isInputLikeTarget } from '@/directions/diagrams/editor/lib/dom';
import type { BoardActions } from './useBoardActions';

export function useCanvasContextMenu(board: BoardActions, editable: boolean) {
  const [canvasContextMenu, setCanvasContextMenu] =
    useState<CanvasContextMenu | null>(null);

  const contextMenuNode = useMemo(
    () =>
      canvasContextMenu?.kind === 'node'
        ? board.nodes.find((node) => node.id === canvasContextMenu.nodeId)
        : undefined,
    [canvasContextMenu, board.nodes],
  );

  const contextMenuEdge = useMemo(
    () =>
      canvasContextMenu?.kind === 'edge'
        ? board.edges.find((edge) => edge.id === canvasContextMenu.edgeId)
        : undefined,
    [canvasContextMenu, board.edges],
  );

  const closeContextMenu = () => setCanvasContextMenu(null);

  const openNodeContextMenu = (
    event: ReactMouseEvent,
    node: CanvasFlowNode,
  ) => {
    if (!editable) return;
    if (isInputLikeTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();

    if (!board.selectedNodeIds.includes(node.id)) {
      board.selectOnlyNode(node.id);
    }
    setCanvasContextMenu({
      kind: 'node',
      nodeId: node.id,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const openEdgeContextMenu = (
    event: ReactMouseEvent,
    edge: CanvasFlowEdge,
  ) => {
    if (!editable) return;
    event.preventDefault();
    event.stopPropagation();

    if (!board.selectedEdgeIds.includes(edge.id)) {
      board.selectOnlyEdge(edge.id);
    }
    setCanvasContextMenu({
      kind: 'edge',
      edgeId: edge.id,
      x: event.clientX,
      y: event.clientY,
    });
  };

  // Delete из меню: элемент в текущем выборе — удаляем весь выбор, иначе только его.
  const deleteContextTarget = () => {
    if (!canvasContextMenu) return;

    if (
      (canvasContextMenu.kind === 'node' &&
        board.selectedNodeIds.includes(canvasContextMenu.nodeId)) ||
      (canvasContextMenu.kind === 'edge' &&
        board.selectedEdgeIds.includes(canvasContextMenu.edgeId))
    ) {
      board.deleteSelected();
    } else if (canvasContextMenu.kind === 'node') {
      board.deleteNodeById(canvasContextMenu.nodeId);
    } else {
      board.deleteEdgeById(canvasContextMenu.edgeId);
    }
    setCanvasContextMenu(null);
  };

  // Пункт «Дублировать» берёт весь выбор, если блок входит в него или это frame с содержимым.
  const duplicateContextNode = (nodeId: string) => {
    if (
      board.selectedNodeIds.includes(nodeId) &&
      (board.selectedNodeIds.length > 1 ||
        board.nodes.find((node) => node.id === nodeId)?.type === 'frameNode')
    ) {
      board.duplicateSelected();
    } else {
      board.duplicateNode(nodeId);
    }
    setCanvasContextMenu(null);
  };

  const swapContextEdge = (edgeId: string) => {
    board.swapEdgeDirection(edgeId);
    setCanvasContextMenu(null);
  };

  return {
    canvasContextMenu,
    contextMenuNode,
    contextMenuEdge,
    closeContextMenu,
    openNodeContextMenu,
    openEdgeContextMenu,
    deleteContextTarget,
    duplicateContextNode,
    swapContextEdge,
  };
}
