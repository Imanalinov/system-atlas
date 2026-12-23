// Подмодуль diagrams: Отвечает за действия панели слоёв: имя, видимость, блокировка и порядок элементов.

import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  reorderEdgeLayers,
  reorderNodeLayers,
  setNodeLayersHidden,
  setNodeLayersLocked,
  type LayerDropPosition,
} from '../lib/layerModel';
import type { BoardSelection } from './useBoardSelection';

export function useLayerActions(selection: BoardSelection, editable: boolean) {
  const { nodes, edges } = selection;
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const clearSelection = useEditorStore((state) => state.clearSelection);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);

  const renameLayerNode = (nodeId: string, name: string) => {
    if (!editable) return;
    const target = nodes.find((node) => node.id === nodeId);
    if (!target || target.data.locked || target.type === 'shapeNode') return;
    takeSnapshot();
    setNodes((current) =>
      current.map((node) => {
        if (node.id !== nodeId) return node;
        switch (node.type) {
          case 'diagramNode':
            return { ...node, data: { ...node.data, title: name } };
          case 'frameNode':
            return { ...node, data: { ...node.data, title: name } };
          case 'textNode':
            return { ...node, data: { ...node.data, text: name } };
          case 'stickyNode':
            return { ...node, data: { ...node.data, text: name } };
          case 'shapeNode':
            return node;
        }
      }),
    );
  };

  const renameLayerEdge = (edgeId: string, name: string) => {
    if (!editable) return;
    const target = edges.find((edge) => edge.id === edgeId);
    if (!target || target.data?.locked) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? { ...edge, data: { ...edge.data, label: name } }
          : edge,
      ),
    );
  };

  const toggleLayerNodeHidden = (nodeId: string) => {
    if (!editable) return;
    const node = nodes.find((item) => item.id === nodeId);
    if (!node) return;
    takeSnapshot();
    setNodes((current) => setNodeLayersHidden(current, nodeId, !node.hidden));
    clearSelection();
  };

  const toggleLayerNodeLocked = (nodeId: string) => {
    if (!editable) return;
    const node = nodes.find((item) => item.id === nodeId);
    if (!node) return;
    takeSnapshot();
    setNodes((current) =>
      setNodeLayersLocked(current, nodeId, !node.data.locked),
    );
  };

  const toggleLayerEdgeHidden = (edgeId: string) => {
    if (!editable) return;
    const edge = edges.find((item) => item.id === edgeId);
    if (!edge) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((item) =>
        item.id === edgeId
          ? { ...item, hidden: !edge.hidden, selected: false }
          : item,
      ),
    );
    clearSelection();
  };

  const toggleLayerEdgeLocked = (edgeId: string) => {
    if (!editable) return;
    const edge = edges.find((item) => item.id === edgeId);
    if (!edge) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((item) =>
        item.id === edgeId
          ? {
              ...item,
              data: { ...item.data, locked: !edge.data?.locked },
            }
          : item,
      ),
    );
  };

  const reorderLayerNode = (
    draggedId: string,
    targetId: string,
    position: LayerDropPosition,
  ) => {
    if (!editable) return;
    if (nodes.find((node) => node.id === draggedId)?.data.locked) return;
    takeSnapshot();
    setNodes((current) =>
      reorderNodeLayers(current, draggedId, targetId, position),
    );
  };

  const reorderLayerEdge = (
    draggedId: string,
    targetId: string,
    position: LayerDropPosition,
  ) => {
    if (!editable) return;
    if (edges.find((edge) => edge.id === draggedId)?.data?.locked) return;
    takeSnapshot();
    setEdges((current) =>
      reorderEdgeLayers(current, draggedId, targetId, position),
    );
  };

  return {
    renameLayerNode,
    renameLayerEdge,
    toggleLayerNodeHidden,
    toggleLayerNodeLocked,
    toggleLayerEdgeHidden,
    toggleLayerEdgeLocked,
    reorderLayerNode,
    reorderLayerEdge,
  };
}
