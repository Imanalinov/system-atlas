// Подмодуль diagrams: Добавляет magnetic object snapping поверх controlled onNodesChange React Flow.

import { useCallback, useState } from 'react';
import type { NodeChange } from '@xyflow/react';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  snapNodePosition,
  type AlignmentGuide,
} from '@/directions/diagrams/editor/lib/nodeLayout';

export function useNodeSnapping(
  onNodesChange: (changes: NodeChange<CanvasFlowNode>[]) => void,
  enabled: boolean,
) {
  const nodes = useEditorStore((state) => state.nodes);
  const selectedNodeIds = useEditorStore((state) => state.selectedNodeIds);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<CanvasFlowNode>[]) => {
      const dragging = changes.filter(
        (change) =>
          change.type === 'position' &&
          change.dragging === true &&
          change.position,
      );
      const dragEnded = changes.some(
        (change) =>
          change.type === 'position' && change.dragging === false,
      );

      if (!enabled || dragging.length !== 1 || selectedNodeIds.length > 1) {
        if (dragEnded || dragging.length === 0) setGuides([]);
        onNodesChange(changes);
        return;
      }

      const active = dragging[0];
      if (active?.type !== 'position' || !active.position) {
        onNodesChange(changes);
        return;
      }
      const snapped = snapNodePosition(active.id, active.position, nodes);
      setGuides(snapped.guides);
      onNodesChange(
        changes.map((change) =>
          change === active ? { ...change, position: snapped.position } : change,
        ),
      );
    },
    [enabled, nodes, onNodesChange, selectedNodeIds.length],
  );

  return { guides, onNodesChange: handleNodesChange };
}
