// Подмодуль diagrams: Отвечает за добавление элементов на доску и правки свойств выбранного элемента.

import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';
import {
  patchNodeGeometry,
  type NodeGeometryPatch,
} from '@/directions/diagrams/canvas/config/nodeGeometry';
import { newElementId } from '@/directions/diagrams/core/lib/id';
import type {
  CanvasFlowNode,
  CanvasFrameData,
  CanvasNodeData,
  CanvasStickyData,
  CanvasTextData,
} from '@/directions/diagrams/core/model/editor';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import { instantiateDiagramPattern } from '@/directions/diagrams/patterns/api/patterns';
import type { DiagramPattern } from '@/directions/diagrams/patterns/model/types';
import { buildPlacedNode, reparentNodeInFrames } from '../lib/boardNodes';
import type { BoardSelection } from './useBoardSelection';

export function useNodeActions(selection: BoardSelection) {
  const { selectedNodeId } = selection;
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const setSelection = useEditorStore((state) => state.setSelection);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);

  const addBlock = (
    preset: BlockPreset,
    position: { x: number; y: number },
  ) => {
    const newNode: CanvasFlowNode = {
      // Стабильный UUID: backend сохраняет id узла как есть (без ремапа).
      id: newElementId(),
      type: 'diagramNode',
      position,
      data: {
        presetId: preset.id,
        type: preset.key,
        title: preset.name,
        fields: {},
      },
    };
    takeSnapshot();
    setNodes((current) => [...current, newNode]);
  };

  // Pattern вставляется как независимая группа: один undo-шаг, новые UUID
  // и групповое выделение всех вставленных nodes.
  const addPattern = (
    pattern: DiagramPattern,
    center: { x: number; y: number },
  ) => {
    const instance = instantiateDiagramPattern(pattern, center);
    const insertedNodeIds = instance.nodes.map((node) => node.id);

    takeSnapshot();
    setNodes((current) => [
      ...current.map((node) =>
        node.selected ? { ...node, selected: false } : node,
      ),
      ...instance.nodes,
    ]);
    setEdges((current) => [
      ...current.map((edge) =>
        edge.selected ? { ...edge, selected: false } : edge,
      ),
      ...instance.edges,
    ]);
    setSelection(insertedNodeIds, []);
  };

  const placeNodeAt = (
    tool: 'text' | 'sticky' | 'frame',
    position: { x: number; y: number },
  ) => {
    takeSnapshot();
    setNodes((current) => {
      const placed = buildPlacedNode(tool, position);
      return placed.type === 'frameNode'
        ? [placed, ...current]
        : [...current, placed];
    });
  };

  const reparentNodeAfterDrag = (nodeId: string) => {
    setNodes((current) => reparentNodeInFrames(current, nodeId));
  };

  const updateSelectedNode = (patch: Partial<CanvasNodeData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'diagramNode'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
    );
  };

  const updateSelectedNodeField = (key: string, value: unknown) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'diagramNode'
          ? {
              ...node,
              data: {
                ...node.data,
                fields: { ...(node.data.fields ?? {}), [key]: value },
              },
            }
          : node,
      ),
    );
  };

  const updateSelectedNodeGeometry = (patch: NodeGeometryPatch) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId ? patchNodeGeometry(node, patch) : node,
      ),
    );
  };

  // Патч выбранной текст-ноды (размер шрифта, выравнивание).
  const updateSelectedTextNode = (patch: Partial<CanvasTextData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'textNode'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
    );
  };

  // Патч выбранного стикера (цвет).
  const updateSelectedStickyNode = (patch: Partial<CanvasStickyData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'stickyNode'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
    );
  };

  const updateSelectedFrameNode = (patch: Partial<CanvasFrameData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'frameNode'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
    );
  };

  return {
    addBlock,
    addPattern,
    placeNodeAt,
    reparentNodeAfterDrag,
    updateSelectedNode,
    updateSelectedNodeField,
    updateSelectedNodeGeometry,
    updateSelectedTextNode,
    updateSelectedStickyNode,
    updateSelectedFrameNode,
  };
}
