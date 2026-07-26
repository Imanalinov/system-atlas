// Подмодуль diagrams: Добавляет magnetic object snapping поверх controlled onNodesChange React Flow.

import { useCallback, useRef, useState } from 'react';
import type { NodeChange } from '@xyflow/react';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import type { AlignmentGuide } from '@/directions/diagrams/canvas/model/alignmentGuide';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import { snapNodePosition } from '@/directions/diagrams/editor/lib/nodeLayout';

type SnappedNodePosition = {
  id: string;
  position: { x: number; y: number };
};

export const preserveSnappedDragEnd = (
  changes: NodeChange<CanvasFlowNode>[],
  snapped: SnappedNodePosition,
): NodeChange<CanvasFlowNode>[] =>
  changes.map((change) =>
    change.type === 'position' &&
    change.dragging === false &&
    change.id === snapped.id
      ? { ...change, position: snapped.position }
      : change,
  );

export function useNodeSnapping(
  onNodesChange: (changes: NodeChange<CanvasFlowNode>[]) => void,
  enabled: boolean,
) {
  const nodes = useEditorStore((state) => state.nodes);
  const selectedNodeIds = useEditorStore((state) => state.selectedNodeIds);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  // React Flow может прислать на drag-end позицию, повторно округлённую по grid.
  // Храним последнюю object-snapped целочисленную позицию до завершения жеста.
  const lastSnappedRef = useRef<SnappedNodePosition | null>(null);

  const handleNodesChange = useCallback(
    (changes: NodeChange<CanvasFlowNode>[]) => {
      const dragging = changes.filter(
        (change) =>
          change.type === 'position' &&
          change.dragging === true &&
          change.position,
      );
      const dragEnded = changes.some(
        (change) => change.type === 'position' && change.dragging === false,
      );

      if (!enabled || dragging.length !== 1 || selectedNodeIds.length > 1) {
        if (dragEnded && lastSnappedRef.current) {
          const lastSnapped = lastSnappedRef.current;
          lastSnappedRef.current = null;
          setGuides([]);
          onNodesChange(preserveSnappedDragEnd(changes, lastSnapped));
          return;
        }
        if (dragEnded || dragging.length === 0) {
          lastSnappedRef.current = null;
          setGuides([]);
        }
        onNodesChange(changes);
        return;
      }

      const active = dragging[0];
      if (active?.type !== 'position' || !active.position) {
        onNodesChange(changes);
        return;
      }
      const snapped = snapNodePosition(active.id, active.position, nodes);
      lastSnappedRef.current = {
        id: active.id,
        position: snapped.position,
      };
      setGuides(snapped.guides);
      onNodesChange(
        changes.map((change) =>
          change === active
            ? { ...change, position: snapped.position }
            : change,
        ),
      );
    },
    [enabled, nodes, onNodesChange, selectedNodeIds.length],
  );

  return { guides, onNodesChange: handleNodesChange };
}
