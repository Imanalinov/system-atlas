// Подмодуль diagrams: Отвечает за действия над каноном доски: создание/дублирование/удаление элементов,
// правки свойств, выбор, направление связей и progressive flow. UI-компоненты только вызывают их.

import {
  addEdge,
  reconnectEdge,
  type Connection,
  type Edge,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import { useCallback, useMemo, useRef } from 'react';
import { instantiateDiagramPattern } from '@/directions/diagrams/patterns/api/patterns';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  DEFAULT_MARKER_END,
  DEFAULT_SOURCE_SIDE,
  DEFAULT_TARGET_SIDE,
  kindToMarker,
} from '@/directions/diagrams/core/model/edgeMarkers';
import {
  autoEdgeSides,
  closestSideToPoint,
  nodeToRect,
  type FlowPoint,
} from '@/directions/diagrams/canvas/lib/floatingEdge';
import { newElementId } from '@/directions/diagrams/core/lib/id';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';
import type { DiagramPattern } from '@/directions/diagrams/patterns/model/types';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
  CanvasFrameData,
  CanvasNodeData,
  CanvasStickyData,
  CanvasTextData,
} from '@/directions/diagrams/core/model/editor';
import {
  buildPlacedNode,
  cloneNode,
  removeNodesPreservingFrameChildren,
  reparentNodeInFrames,
} from '../lib/boardNodes';
import { useFlowActions } from './useFlowActions';
import {
  createBoardClipboard,
  instantiateBoardClipboard,
  type BoardClipboard,
} from '../lib/boardClipboard';
import {
  alignNodes,
  arrangeFlowNodes,
  canArrangeFlowNodes,
  canLayoutNodes,
  distributeNodes,
  equalizeNodeSizes,
  type NodeAlignAction,
  type NodeDistributeAxis,
  type NodeEqualSize,
} from '../lib/nodeLayout';
import {
  movableSelectedNodeIds,
  nudgeNodes,
} from '../lib/nodeMovement';
import {
  reorderEdgeLayers,
  reorderNodeLayers,
  setNodeLayersHidden,
  setNodeLayersLocked,
  type LayerDropPosition,
} from '../lib/layerModel';
import {
  patchNodeGeometry,
  type NodeGeometryPatch,
} from '@/directions/diagrams/canvas/config/nodeGeometry';

// При удалении шага очищает ведущие к нему варианты; развилка с одним вариантом перестаёт быть развилкой.
const removeEdgesAndFlowReferences = (
  current: CanvasFlowEdge[],
  removedEdgeIds: Set<string>,
) =>
  current
    .filter((edge) => !removedEdgeIds.has(edge.id))
    .map((edge) => {
      if (!edge.data?.flowBranches) return edge;
      const remainingBranches = edge.data.flowBranches.filter(
        (branch) => !removedEdgeIds.has(branch.targetEdgeId),
      );
      const data = { ...edge.data };
      if (remainingBranches.length >= 2) {
        data.flowBranches = remainingBranches;
      } else {
        delete data.flowQuestion;
        delete data.flowBranches;
      }
      return { ...edge, data };
    });

export function useBoardActions(editable: boolean) {
  const flowActions = useFlowActions();
  const nodes = useEditorStore((state) => state.nodes);
  const edges = useEditorStore((state) => state.edges);
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const selectedNodeIds = useEditorStore((state) => state.selectedNodeIds);
  const selectedEdgeIds = useEditorStore((state) => state.selectedEdgeIds);
  const setSelection = useEditorStore((state) => state.setSelection);
  const clearSelection = useEditorStore((state) => state.clearSelection);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);
  // Снимок перед редактированием поля в Properties: один шаг истории на один фокус поля.
  const propertyEditSnapshotRef = useRef<string | null>(null);
  const clipboardRef = useRef<BoardClipboard | null>(null);
  const pasteCountRef = useRef(0);
  const nudgeGestureActiveRef = useRef(false);

  // Properties-панель показывает один элемент; группа (>1) даёт bbox и групповые действия.
  const totalSelected = selectedNodeIds.length + selectedEdgeIds.length;
  const isGroupSelection = totalSelected > 1;
  const selectedHasLockedNode = selectedNodeIds.some(
    (id) => nodes.find((node) => node.id === id)?.data.locked,
  );
  const canAlignSelection =
    !selectedHasLockedNode && canLayoutNodes(nodes, selectedNodeIds);
  const canDistributeSelection =
    !selectedHasLockedNode && canLayoutNodes(nodes, selectedNodeIds, 3);
  const canArrangeFlowSelection =
    !selectedHasLockedNode && canArrangeFlowNodes(nodes, selectedNodeIds);
  const selectedNodeId =
    totalSelected === 1 && selectedNodeIds.length === 1
      ? selectedNodeIds[0]
      : null;
  const selectedEdgeId =
    totalSelected === 1 && selectedEdgeIds.length === 1
      ? selectedEdgeIds[0]
      : null;

  const selectedNode = useMemo(
    () =>
      selectedNodeId
        ? nodes.find((node) => node.id === selectedNodeId)
        : undefined,
    [nodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () =>
      selectedEdgeId
        ? edges.find((edge) => edge.id === selectedEdgeId)
        : undefined,
    [edges, selectedEdgeId],
  );
  const selectedLayerLocked = Boolean(
    selectedNode?.data.locked || selectedEdge?.data?.locked,
  );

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

  const onSelectionChange = useCallback(
    ({ nodes: selected, edges: selectedEdges }: OnSelectionChangeParams) => {
      setSelection(
        selected.map((node) => node.id),
        selectedEdges.map((edge) => edge.id),
      );
    },
    [setSelection],
  );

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
    setNodes((current) =>
      arrangeFlowNodes(current, edges, selectedNodeIds),
    );
  };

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

  const selectOnlyNode = (nodeId: string) => {
    setNodes((current) =>
      current.map((node) =>
        node.id === nodeId
          ? { ...node, selected: true }
          : node.selected
            ? { ...node, selected: false }
            : node,
      ),
    );
    setEdges((current) =>
      current.map((edge) =>
        edge.selected ? { ...edge, selected: false } : edge,
      ),
    );
    setSelection([nodeId], []);
  };

  const selectOnlyEdge = (edgeId: string) => {
    setNodes((current) =>
      current.map((node) =>
        node.selected ? { ...node, selected: false } : node,
      ),
    );
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? { ...edge, selected: true }
          : edge.selected
            ? { ...edge, selected: false }
            : edge,
      ),
    );
    setSelection([], [edgeId]);
  };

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

  const duplicateNode = (nodeId: string) => {
    const node = nodes.find((item) => item.id === nodeId);
    if (!node) return;

    const duplicatedId = newElementId();
    const duplicated = cloneNode(node, duplicatedId);
    takeSnapshot();
    setNodes((current) => [
      ...current.map((item) =>
        item.selected ? { ...item, selected: false } : item,
      ),
      duplicated,
    ]);
    setEdges((current) =>
      current.map((edge) =>
        edge.selected ? { ...edge, selected: false } : edge,
      ),
    );
    setSelection([duplicatedId], []);
  };

  const copySelected = () => {
    if (!editable) return;
    const clipboard = createBoardClipboard(
      nodes,
      edges,
      selectedNodeIds,
    );
    if (!clipboard) return;
    clipboardRef.current = clipboard;
    pasteCountRef.current = 0;
  };

  const insertClipboard = (clipboard: BoardClipboard, step: number) => {
    const instance = instantiateBoardClipboard(clipboard, {
      x: 32 * step,
      y: 32 * step,
    });
    const insertedIds = instance.nodes.map((node) => node.id);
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
    setSelection(insertedIds, []);
  };

  const pasteClipboard = () => {
    if (!editable || !clipboardRef.current) return;
    pasteCountRef.current += 1;
    insertClipboard(clipboardRef.current, pasteCountRef.current);
  };

  const duplicateSelected = () => {
    if (!editable) return;
    const clipboard = createBoardClipboard(
      nodes,
      edges,
      selectedNodeIds,
    );
    if (!clipboard) return;
    insertClipboard(clipboard, 1);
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

  const deleteNodeById = (nodeId: string) => {
    if (nodes.find((node) => node.id === nodeId)?.data.locked) return;
    takeSnapshot();
    setNodes((current) =>
      removeNodesPreservingFrameChildren(current, new Set([nodeId])),
    );
    setEdges((current) => {
      const removedEdgeIds = new Set(
        current
          .filter((edge) => edge.source === nodeId || edge.target === nodeId)
          .map((edge) => edge.id),
      );
      return removeEdgesAndFlowReferences(current, removedEdgeIds);
    });
    clearSelection();
  };

  const deleteEdgeById = (edgeId: string) => {
    if (edges.find((edge) => edge.id === edgeId)?.data?.locked) return;
    takeSnapshot();
    setEdges((current) =>
      removeEdgesAndFlowReferences(current, new Set([edgeId])),
    );
    clearSelection();
  };

  // Удаляет весь выбор: ноды + связи, привязанные к ним, + явно выбранные связи.
  const deleteSelected = () => {
    const nodeIds = new Set(
      selectedNodeIds.filter(
        (id) => !nodes.find((node) => node.id === id)?.data.locked,
      ),
    );
    const edgeIds = new Set(
      selectedEdgeIds.filter(
        (id) => !edges.find((edge) => edge.id === id)?.data?.locked,
      ),
    );
    if (nodeIds.size === 0 && edgeIds.size === 0) return;

    takeSnapshot();
    if (nodeIds.size > 0) {
      setNodes((current) =>
        removeNodesPreservingFrameChildren(current, nodeIds),
      );
    }
    setEdges((current) => {
      const removedEdgeIds = new Set(edgeIds);
      current.forEach((edge) => {
        if (nodeIds.has(edge.source) || nodeIds.has(edge.target)) {
          removedEdgeIds.add(edge.id);
        }
      });
      return removeEdgesAndFlowReferences(current, removedEdgeIds);
    });
    clearSelection();
  };

  const beginPropertyEdit = (key: string) => {
    if (!editable || propertyEditSnapshotRef.current === key) {
      return;
    }
    takeSnapshot();
    propertyEditSnapshotRef.current = key;
  };

  const endPropertyEdit = () => {
    propertyEditSnapshotRef.current = null;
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
    nodes,
    edges,
    selectedNodeIds,
    selectedEdgeIds,
    totalSelected,
    isGroupSelection,
    canAlignSelection,
    canDistributeSelection,
    canArrangeFlowSelection,
    selectedNodeId,
    selectedEdgeId,
    selectedNode,
    selectedEdge,
    selectedLayerLocked,
    onConnect,
    connectNodesAt,
    onReconnect,
    onSelectionChange,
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
    alignSelectedNodes,
    distributeSelectedNodes,
    equalizeSelectedNodeSizes,
    arrangeSelectedFlow,
    updateSelectedEdgeLabel,
    selectOnlyNode,
    selectOnlyEdge,
    renameLayerNode,
    renameLayerEdge,
    toggleLayerNodeHidden,
    toggleLayerNodeLocked,
    toggleLayerEdgeHidden,
    toggleLayerEdgeLocked,
    reorderLayerNode,
    reorderLayerEdge,
    duplicateNode,
    copySelected,
    pasteClipboard,
    duplicateSelected,
    nudgeSelectedNodes,
    endNudgeGesture,
    deleteNodeById,
    deleteEdgeById,
    deleteSelected,
    beginPropertyEdit,
    endPropertyEdit,
    patchSelectedEdge,
    patchSelectedEdgeData,
    swapEdgeDirection,
    swapSelectedEdgeDirection,
    setSelectedEdgeAutoAttach,
    ...flowActions,
  };
}
