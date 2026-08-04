// Подмодуль diagrams: Описывает чистую state machine проигрывания линейного Flow без изменения диаграммы.

import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';

export const FLOW_PLAYBACK_INTERVAL_MS = 3_000;

export type FlowPlaybackStatus =
  | 'idle'
  | 'playing'
  | 'paused'
  | 'finished';

export type FlowPlaybackState = {
  status: FlowPlaybackStatus;
  activeEdgeId: string | null;
};

export const IDLE_FLOW_PLAYBACK: FlowPlaybackState = {
  status: 'idle',
  activeEdgeId: null,
};

export const getOrderedFlowEdges = (
  edges: CanvasFlowEdge[],
): CanvasFlowEdge[] =>
  edges
    .filter((edge) => typeof edge.data?.flowOrder === 'number')
    .sort(
      (left, right) =>
        (left.data?.flowOrder ?? 0) - (right.data?.flowOrder ?? 0),
    );

export const playFlow = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
): FlowPlaybackState => {
  if (steps.length === 0) {
    return IDLE_FLOW_PLAYBACK;
  }

  const activeStepExists = steps.some(
    (step) => step.id === state.activeEdgeId,
  );
  const shouldRestart = state.status === 'finished' || !activeStepExists;

  return {
    status: 'playing',
    activeEdgeId: shouldRestart ? steps[0].id : state.activeEdgeId,
  };
};

export const pauseFlow = (
  state: FlowPlaybackState,
): FlowPlaybackState =>
  state.activeEdgeId
    ? { ...state, status: 'paused' }
    : IDLE_FLOW_PLAYBACK;

export const advanceFlow = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
): FlowPlaybackState => {
  if (state.status !== 'playing') {
    return state;
  }

  const activeIndex = steps.findIndex(
    (step) => step.id === state.activeEdgeId,
  );
  if (activeIndex < 0) {
    return playFlow(IDLE_FLOW_PLAYBACK, steps);
  }
  if (activeIndex === steps.length - 1) {
    return { ...state, status: 'finished' };
  }

  return {
    status: 'playing',
    activeEdgeId: steps[activeIndex + 1].id,
  };
};

export const moveFlowPlayback = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
  direction: -1 | 1,
): FlowPlaybackState => {
  if (steps.length === 0) {
    return IDLE_FLOW_PLAYBACK;
  }

  const activeIndex = steps.findIndex(
    (step) => step.id === state.activeEdgeId,
  );
  const startIndex = activeIndex < 0 ? 0 : activeIndex;
  const targetIndex = Math.min(
    steps.length - 1,
    Math.max(0, startIndex + direction),
  );

  return {
    status: state.status === 'playing' ? 'playing' : 'paused',
    activeEdgeId: steps[targetIndex].id,
  };
};

export const selectFlowPlaybackStep = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
  edgeId: string,
): FlowPlaybackState => {
  if (!steps.some((step) => step.id === edgeId)) {
    return state;
  }

  return {
    status: state.status === 'playing' ? 'playing' : 'paused',
    activeEdgeId: edgeId,
  };
};

export const reconcileFlowPlayback = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
): FlowPlaybackState =>
  state.activeEdgeId && steps.some((step) => step.id === state.activeEdgeId)
    ? state
    : IDLE_FLOW_PLAYBACK;
