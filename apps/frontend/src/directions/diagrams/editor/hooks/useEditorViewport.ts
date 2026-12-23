// Подмодуль diagrams: Отвечает за связь экрана с координатами полотна и вставку элементов в центр видимой области.

import type { ReactFlowInstance } from '@xyflow/react';
import { useRef } from 'react';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import { getBlockPositionNearViewportCenter } from '@/directions/diagrams/editor/lib/blockPlacement';
import type { DiagramPattern } from '@/directions/diagrams/patterns/model/types';
import type { BoardActions } from './useBoardActions';

export function useEditorViewport(board: BoardActions) {
  // Инстанс React Flow для перевода экранных координат клика в координаты полотна (click-to-place).
  const rfInstance = useRef<ReactFlowInstance<
    CanvasFlowNode,
    CanvasFlowEdge
  > | null>(null);
  const canvasViewportRef = useRef<HTMLDivElement>(null);

  const getViewportCenter = () => {
    const instance = rfInstance.current;
    const canvas = canvasViewportRef.current;
    if (!instance || !canvas) return;
    const bounds = canvas.getBoundingClientRect();
    return instance.screenToFlowPosition({
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
    });
  };

  const addPatternAtViewportCenter = (pattern: DiagramPattern) => {
    const center = getViewportCenter();
    if (!center) return;
    board.addPattern(pattern, center);
  };

  const addBlockAtViewportCenter = (preset: BlockPreset) => {
    const instance = rfInstance.current;
    const center = getViewportCenter();
    if (!instance || !center) return;
    const position = getBlockPositionNearViewportCenter(
      center,
      board.nodes,
      instance.getZoom(),
    );
    board.addBlock(preset, position);
  };

  return {
    rfInstance,
    canvasViewportRef,
    addPatternAtViewportCenter,
    addBlockAtViewportCenter,
  };
}
