// Подмодуль diagrams: Отвечает за производный слой рендера: порядок слоёв, цвет маркеров, подсветка шага flow
// и переносимого конца связи. Канон доски при этом не меняется.

import type { ReactFlowInstance } from '@xyflow/react';
import { useEffect, useMemo, type RefObject } from 'react';
import { useTheme } from '@/shared/ui/theme-provider';
import { withEdgeMarkerColors } from '@/directions/diagrams/canvas/config/edgeColors';
import {
  withEdgeLayers,
  withElementLayers,
} from '@/directions/diagrams/canvas/config/elementLayers';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import type { ReconnectingEdge } from './useConnectionGestures';
import type { FlowPlayback } from './useFlowPlayback';

type UseCanvasElementsOptions = {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  playback: FlowPlayback;
  reconnectingEdge: ReconnectingEdge | null;
  rfInstance: RefObject<ReactFlowInstance<
    CanvasFlowNode,
    CanvasFlowEdge
  > | null>;
};

export function useCanvasElements({
  nodes,
  edges,
  playback,
  reconnectingEdge,
  rfInstance,
}: UseCanvasElementsOptions) {
  // Канон хранит токен цвета, а маркерам React Flow нужен конкретный цвет текущей темы.
  const { resolvedTheme } = useTheme();
  const activePlaybackEdge = playback.activeEdgeId
    ? edges.find((edge) => edge.id === playback.activeEdgeId)
    : undefined;
  const activePlaybackSourceId = activePlaybackEdge?.source;
  const activePlaybackTargetId = activePlaybackEdge?.target;
  const branchChoiceEdgeIds = useMemo(
    () => new Set(playback.branchChoices.map((branch) => branch.targetEdgeId)),
    [playback.branchChoices],
  );
  const playbackFocusNodeIds = useMemo(() => {
    const nodeIds = new Set<string>();
    if (activePlaybackSourceId) nodeIds.add(activePlaybackSourceId);
    if (activePlaybackTargetId) nodeIds.add(activePlaybackTargetId);
    edges.forEach((edge) => {
      if (branchChoiceEdgeIds.has(edge.id)) {
        nodeIds.add(edge.source);
        nodeIds.add(edge.target);
      }
    });
    return nodeIds;
  }, [
    activePlaybackSourceId,
    activePlaybackTargetId,
    edges,
    branchChoiceEdgeIds,
  ]);
  useEffect(() => {
    const instance = rfInstance.current;
    if (!instance || !activePlaybackSourceId || !activePlaybackTargetId) {
      return;
    }

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    void instance.fitView({
      nodes: Array.from(playbackFocusNodeIds, (id) => ({ id })),
      padding: 0.35,
      maxZoom: 1.4,
      duration: reduceMotion ? 0 : 500,
    });
  }, [
    playback.activeEdgeId,
    activePlaybackSourceId,
    activePlaybackTargetId,
    playbackFocusNodeIds,
    rfInstance,
  ]);

  const themedEdges = useMemo<CanvasFlowEdge[]>(
    () =>
      withEdgeLayers(
        edges.map((edge) => {
          const playbackState = activePlaybackEdge
            ? edge.id === activePlaybackEdge.id
              ? 'active'
              : branchChoiceEdgeIds.has(edge.id)
                ? 'candidate'
                : 'dimmed'
            : undefined;
          return withEdgeMarkerColors(
            {
              ...edge,
              selected: activePlaybackEdge ? false : edge.selected,
              className: [
                edge.className,
                reconnectingEdge?.edgeId === edge.id
                  ? `atlas-edge-reconnecting-${reconnectingEdge.handleType}`
                  : undefined,
                playbackState ? `atlas-flow-edge-${playbackState}` : undefined,
              ]
                .filter(Boolean)
                .join(' '),
              data: {
                ...edge.data,
                playbackState,
              },
            },
            resolvedTheme,
          );
        }),
        nodes,
      ),
    [
      activePlaybackEdge,
      edges,
      nodes,
      branchChoiceEdgeIds,
      reconnectingEdge,
      resolvedTheme,
    ],
  );
  const layeredNodes = useMemo(
    () =>
      withElementLayers(
        nodes.map((node) => ({
          ...node,
          selected: activePlaybackEdge ? false : node.selected,
          className: [
            node.className,
            reconnectingEdge?.nodeId === node.id
              ? `atlas-node-reconnecting-${reconnectingEdge.handleId ?? 'all'}`
              : undefined,
            activePlaybackEdge
              ? playbackFocusNodeIds.has(node.id)
                ? 'atlas-flow-node-active'
                : 'atlas-flow-node-dimmed'
              : undefined,
          ]
            .filter(Boolean)
            .join(' '),
        })),
      ),
    [activePlaybackEdge, playbackFocusNodeIds, nodes, reconnectingEdge],
  );

  return {
    layeredNodes,
    themedEdges,
    isPlaybackActive: Boolean(activePlaybackEdge),
  };
}
