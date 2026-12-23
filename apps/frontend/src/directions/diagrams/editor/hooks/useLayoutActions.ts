// Подмодуль diagrams: Отвечает за положение выбранных элементов: выравнивание, распределение, раскладка flow и сдвиг с клавиатуры.

import { useRef } from 'react';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  alignNodes,
  arrangeFlowNodes,
  distributeNodes,
  equalizeNodeSizes,
  type NodeAlignAction,
  type NodeDistributeAxis,
  type NodeEqualSize,
} from '../lib/nodeLayout';
import { movableSelectedNodeIds, nudgeNodes } from '../lib/nodeMovement';
import type { BoardSelection } from './useBoardSelection';

export function useLayoutActions(selection: BoardSelection, editable: boolean) {
  const {
    nodes,
    edges,
    selectedNodeIds,
    canAlignSelection,
    canDistributeSelection,
    canArrangeFlowSelection,
  } = selection;
  const setNodes = useEditorStore((state) => state.setNodes);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);
  const nudgeGestureActiveRef = useRef(false);

  const alignSelectedNodes = (action: NodeAlignAction) => {
    if (!canAlignSelection) return;
    takeSnapshot();
    setNodes((current) => alignNodes(current, selectedNodeIds, action));
  };

  const distributeSelectedNodes = (axis: NodeDistributeAxis) => {
    if (!canDistributeSelection) return;
    takeSnapshot();
    setNodes((current) => distributeNodes(current, selectedNodeIds, axis));
  };

  const equalizeSelectedNodeSizes = (dimension: NodeEqualSize) => {
    if (!canAlignSelection) return;
    takeSnapshot();
    setNodes((current) =>
      equalizeNodeSizes(current, selectedNodeIds, dimension),
    );
  };

  const arrangeSelectedFlow = () => {
    if (!canArrangeFlowSelection) return;
    takeSnapshot();
    setNodes((current) => arrangeFlowNodes(current, edges, selectedNodeIds));
  };

  const nudgeSelectedNodes = (delta: { x: number; y: number }) => {
    const unlockedSelectedNodeIds = selectedNodeIds.filter(
      (id) => !nodes.find((node) => node.id === id)?.data.locked,
    );
    if (
      !editable ||
      movableSelectedNodeIds(nodes, unlockedSelectedNodeIds).length === 0
    )
      return false;
    if (!nudgeGestureActiveRef.current) {
      takeSnapshot();
      nudgeGestureActiveRef.current = true;
    }
    setNodes((current) => nudgeNodes(current, unlockedSelectedNodeIds, delta));
    return true;
  };

  const endNudgeGesture = () => {
    nudgeGestureActiveRef.current = false;
  };

  return {
    alignSelectedNodes,
    distributeSelectedNodes,
    equalizeSelectedNodeSizes,
    arrangeSelectedFlow,
    nudgeSelectedNodes,
    endNudgeGesture,
  };
}
