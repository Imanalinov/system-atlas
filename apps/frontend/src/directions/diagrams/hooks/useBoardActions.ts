// Отвечает за действия над каноном доски: создание/дублирование/удаление элементов,
// правки свойств, выбор, направление связей и progressive flow. UI-компоненты только вызывают их.

import {
  addEdge,
  reconnectEdge,
  type Connection,
  type Edge,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import { useCallback, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { STICKY_DEFAULT_SIZE } from '../components/StickyNode';
import { instantiateDiagramPattern } from '../api/patterns';
import { DEFAULT_STICKY_COLOR } from '../presets/stickyColors';
import { useEditorStore } from '../store/editorStore';
import {
  DEFAULT_MARKER_END,
  DEFAULT_SOURCE_SIDE,
  DEFAULT_TARGET_SIDE,
  kindToMarker,
} from '../utils/edgeMarkers';
import {
  autoEdgeSides,
  closestSideToPoint,
  nodeToRect,
  type FlowPoint,
} from '../utils/floatingEdge';
import { newElementId } from '../utils/id';
import type { BlockPreset } from '../types/presets';
import type { DiagramPattern } from '../types/patterns';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
  CanvasNodeData,
  CanvasStickyData,
  CanvasTextData,
} from '../types/editor';

export function useBoardActions(editable: boolean) {
  const { t } = useTranslation('diagrams');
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

  // Properties-панель показывает один элемент; группа (>1) даёт bbox и групповые действия.
  const totalSelected = selectedNodeIds.length + selectedEdgeIds.length;
  const isGroupSelection = totalSelected > 1;
  const selectedNodeId =
    totalSelected === 1 && selectedNodeIds.length === 1 ? selectedNodeIds[0] : null;
  const selectedEdgeId =
    totalSelected === 1 && selectedEdgeIds.length === 1 ? selectedEdgeIds[0] : null;

  const selectedNode = useMemo(
    () => (selectedNodeId ? nodes.find((node) => node.id === selectedNodeId) : undefined),
    [nodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () => (selectedEdgeId ? edges.find((edge) => edge.id === selectedEdgeId) : undefined),
    [edges, selectedEdgeId],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const edgeId = newElementId();
      takeSnapshot();
      setNodes((current) =>
        current.map((node) => (node.selected ? { ...node, selected: false } : node)),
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
          current.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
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

  const addBlock = (preset: BlockPreset) => {
    const newNode: CanvasFlowNode = {
      // Стабильный UUID: backend сохраняет id узла как есть (без ремапа).
      id: newElementId(),
      type: 'diagramNode',
      position: { x: 120 + nodes.length * 24, y: 80 + nodes.length * 18 },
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
  const addPattern = (pattern: DiagramPattern, center: { x: number; y: number }) => {
    const instance = instantiateDiagramPattern(pattern, center);
    const insertedNodeIds = instance.nodes.map((node) => node.id);

    takeSnapshot();
    setNodes((current) => [
      ...current.map((node) => (node.selected ? { ...node, selected: false } : node)),
      ...instance.nodes,
    ]);
    setEdges((current) => [
      ...current.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
      ...instance.edges,
    ]);
    setSelection(insertedNodeIds, []);
  };

  // В режиме text/sticky клик по пустому холсту ставит элемент в точке клика.
  const buildPlacedNode = (
    tool: 'text' | 'sticky',
    position: { x: number; y: number },
  ): CanvasFlowNode => {
    if (tool === 'sticky') {
      return {
        id: newElementId(),
        type: 'stickyNode',
        position,
        width: STICKY_DEFAULT_SIZE,
        height: STICKY_DEFAULT_SIZE,
        data: { text: '', color: DEFAULT_STICKY_COLOR },
        selected: true,
      };
    }
    return {
      id: newElementId(),
      type: 'textNode',
      position,
      data: { text: '' },
      selected: true,
    };
  };

  const placeNodeAt = (tool: 'text' | 'sticky', position: { x: number; y: number }) => {
    takeSnapshot();
    setNodes((current) => [...current, buildPlacedNode(tool, position)]);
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
              data: { ...node.data, fields: { ...(node.data.fields ?? {}), [key]: value } },
            }
          : node,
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

  const updateSelectedEdgeLabel = (label: string) => {
    if (!selectedEdgeId) return;
    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdgeId ? { ...edge, data: { ...edge.data, label } } : edge,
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
      current.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
    );
    setSelection([nodeId], []);
  };

  const selectOnlyEdge = (edgeId: string) => {
    setNodes((current) =>
      current.map((node) => (node.selected ? { ...node, selected: false } : node)),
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

  const cloneNode = (node: CanvasFlowNode, id: string): CanvasFlowNode => {
    const position = { x: node.position.x + 32, y: node.position.y + 32 };
    const base = {
      ...node,
      id,
      position,
      selected: true,
    };

    switch (node.type) {
      case 'diagramNode':
        return {
          ...base,
          type: 'diagramNode',
          data: {
            ...node.data,
            fields: { ...(node.data.fields ?? {}) },
          },
        };
      case 'textNode':
        return { ...base, type: 'textNode', data: { ...node.data } };
      case 'stickyNode':
        return { ...base, type: 'stickyNode', data: { ...node.data } };
      case 'shapeNode':
        return { ...base, type: 'shapeNode', data: { ...node.data } };
    }
  };

  const duplicateNode = (nodeId: string) => {
    const node = nodes.find((item) => item.id === nodeId);
    if (!node) return;

    const duplicatedId = newElementId();
    const duplicated = cloneNode(node, duplicatedId);
    takeSnapshot();
    setNodes((current) => [
      ...current.map((item) => (item.selected ? { ...item, selected: false } : item)),
      duplicated,
    ]);
    setEdges((current) =>
      current.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
    );
    setSelection([duplicatedId], []);
  };

  const deleteNodeById = (nodeId: string) => {
    takeSnapshot();
    setNodes((current) => current.filter((node) => node.id !== nodeId));
    setEdges((current) =>
      current.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
    );
    clearSelection();
  };

  const deleteEdgeById = (edgeId: string) => {
    takeSnapshot();
    setEdges((current) => current.filter((edge) => edge.id !== edgeId));
    clearSelection();
  };

  // Удаляет весь выбор: ноды + связи, привязанные к ним, + явно выбранные связи.
  const deleteSelected = () => {
    const nodeIds = new Set(selectedNodeIds);
    const edgeIds = new Set(selectedEdgeIds);
    if (nodeIds.size === 0 && edgeIds.size === 0) return;

    takeSnapshot();
    if (nodeIds.size > 0) {
      setNodes((current) => current.filter((node) => !nodeIds.has(node.id)));
    }
    setEdges((current) =>
      current.filter(
        (edge) =>
          !edgeIds.has(edge.id) && !nodeIds.has(edge.source) && !nodeIds.has(edge.target),
      ),
    );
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
    if (!selectedEdgeId) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => (edge.id === selectedEdgeId ? { ...edge, ...patch } : edge)),
    );
  };

  // Точечный патч data выбранной связи (стиль линии, цвет) — дискретное действие.
  const patchSelectedEdgeData = (patch: Partial<CanvasEdgeData>) => {
    if (!selectedEdgeId) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdgeId ? { ...edge, data: { ...edge.data, ...patch } } : edge,
      ),
    );
  };

  // Меняет местами начало и конец связи: узлы, стороны привязки, auto-флаги и маркеры.
  const swapEdgeDirection = (edgeId: string) => {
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
    if (!selectedEdge) return;
    takeSnapshot();

    if (enabled) {
      setEdges((current) =>
        current.map((edge) =>
          edge.id === selectedEdge.id
            ? { ...edge, data: { ...edge.data, sourceAuto: true, targetAuto: true } }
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
        ? autoEdgeSides(sourceRect, targetRect, selectedEdge.data?.waypoints ?? [])
        : null;

    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdge.id
          ? {
              ...edge,
              sourceHandle:
                edge.data?.sourceAuto && sides ? sides.source : edge.sourceHandle,
              targetHandle:
                edge.data?.targetAuto && sides ? sides.target : edge.targetHandle,
              data: { ...edge.data, sourceAuto: false, targetAuto: false },
            }
          : edge,
      ),
    );
  };

  // Flow — необязательный упорядоченный слой поверх существующих связей.
  const flowEdges = useMemo(
    () =>
      edges
        .filter((edge) => typeof edge.data?.flowOrder === 'number')
        .sort((left, right) => (left.data?.flowOrder ?? 0) - (right.data?.flowOrder ?? 0)),
    [edges],
  );

  const selectFlowEdge = (edgeId: string) => {
    setNodes((current) =>
      current.map((node) => (node.selected ? { ...node, selected: false } : node)),
    );
    setEdges((current) =>
      current.map((edge) => ({ ...edge, selected: edge.id === edgeId })),
    );
    setSelection([], [edgeId]);
  };

  const addFlowStep = (edgeId: string) => {
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              data: {
                ...edge.data,
                flowOrder: flowEdges.length + 1,
                flowTitle:
                  edge.data?.flowTitle ??
                  edge.data?.label ??
                  t('editor.flowStepDefault', { number: flowEdges.length + 1 }),
              },
            }
          : edge,
      ),
    );
  };

  const patchFlowStep = (edgeId: string, patch: Partial<CanvasEdgeData>) => {
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId ? { ...edge, data: { ...edge.data, ...patch } } : edge,
      ),
    );
  };

  const moveFlowStep = (edgeId: string, direction: -1 | 1) => {
    const index = flowEdges.findIndex((edge) => edge.id === edgeId);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= flowEdges.length) return;

    const reordered = [...flowEdges];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
    const orders = new Map(reordered.map((edge, order) => [edge.id, order + 1]));

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => {
        const flowOrder = orders.get(edge.id);
        return flowOrder ? { ...edge, data: { ...edge.data, flowOrder } } : edge;
      }),
    );
  };

  const removeFlowStep = (edgeId: string) => {
    const remainingIds = flowEdges
      .filter((edge) => edge.id !== edgeId)
      .map((edge) => edge.id);
    const orders = new Map(remainingIds.map((id, order) => [id, order + 1]));

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => {
        if (edge.id === edgeId) {
          const data = { ...edge.data };
          delete data.flowOrder;
          delete data.flowTitle;
          delete data.flowDescription;
          return { ...edge, data };
        }
        const flowOrder = orders.get(edge.id);
        return flowOrder ? { ...edge, data: { ...edge.data, flowOrder } } : edge;
      }),
    );
  };

  return {
    nodes,
    edges,
    selectedNodeIds,
    selectedEdgeIds,
    totalSelected,
    isGroupSelection,
    selectedNodeId,
    selectedEdgeId,
    selectedNode,
    selectedEdge,
    onConnect,
    connectNodesAt,
    onReconnect,
    onSelectionChange,
    addBlock,
    addPattern,
    placeNodeAt,
    updateSelectedNode,
    updateSelectedNodeField,
    updateSelectedTextNode,
    updateSelectedStickyNode,
    updateSelectedEdgeLabel,
    selectOnlyNode,
    selectOnlyEdge,
    duplicateNode,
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
    selectFlowEdge,
    addFlowStep,
    patchFlowStep,
    moveFlowStep,
    removeFlowStep,
  };
}
