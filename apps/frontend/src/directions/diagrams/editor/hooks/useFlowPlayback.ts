// Управляет таймером Flow playback, оставляя порядок и переходы в чистой state machine.

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';
import {
  FLOW_PLAYBACK_INTERVAL_MS,
  IDLE_FLOW_PLAYBACK,
  advanceFlow,
  chooseFlowBranch,
  getFlowBranchChoices,
  getOrderedFlowEdges,
  moveFlowPlayback,
  pauseFlow,
  playFlow,
  reconcileFlowPlayback,
  selectFlowPlaybackStep,
} from '../lib/flowPlayback';

export function useFlowPlayback(edges: CanvasFlowEdge[]) {
  const steps = useMemo(() => getOrderedFlowEdges(edges), [edges]);
  const [state, setState] = useState(IDLE_FLOW_PLAYBACK);

  useEffect(() => {
    setState((current) => reconcileFlowPlayback(current, steps));
  }, [steps]);

  useEffect(() => {
    if (state.status !== 'playing') {
      return;
    }

    const timer = window.setTimeout(() => {
      setState((current) => advanceFlow(current, steps));
    }, FLOW_PLAYBACK_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [state.activeEdgeId, state.status, steps]);

  const toggle = useCallback(() => {
    setState((current) =>
      current.status === 'playing'
        ? pauseFlow(current)
        : playFlow(current, steps),
    );
  }, [steps]);

  const stop = useCallback(() => setState(IDLE_FLOW_PLAYBACK), []);

  const previous = useCallback(() => {
    setState((current) => moveFlowPlayback(current, steps, -1));
  }, [steps]);

  const next = useCallback(() => {
    setState((current) => moveFlowPlayback(current, steps, 1));
  }, [steps]);

  const selectStep = useCallback(
    (edgeId: string) => {
      setState((current) => selectFlowPlaybackStep(current, steps, edgeId));
    },
    [steps],
  );

  const chooseBranch = useCallback(
    (targetEdgeId: string) => {
      setState((current) => chooseFlowBranch(current, steps, targetEdgeId));
    },
    [steps],
  );

  const activeStepIndex = steps.findIndex(
    (step) => step.id === state.activeEdgeId,
  );
  const activeStep = activeStepIndex >= 0 ? steps[activeStepIndex] : undefined;
  const branchChoices = useMemo(
    () =>
      state.status === 'awaiting-choice'
        ? getFlowBranchChoices(activeStep, steps)
        : [],
    [activeStep, state.status, steps],
  );

  return {
    ...state,
    steps,
    activeStepIndex,
    toggle,
    stop,
    previous,
    next,
    selectStep,
    branchChoices,
    chooseBranch,
  };
}

export type FlowPlayback = ReturnType<typeof useFlowPlayback>;
