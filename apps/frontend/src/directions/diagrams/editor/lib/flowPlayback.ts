// Подмодуль diagrams: Описывает чистую state machine проигрывания линейного и ветвящегося Flow.

import type {
  CanvasFlowBranch,
  CanvasFlowEdge,
} from '@/directions/diagrams/core/model/editor';

export const FLOW_PLAYBACK_INTERVAL_MS = 3_000;

export type FlowPlaybackStatus =
  'idle' | 'playing' | 'paused' | 'awaiting-choice' | 'finished';

export type FlowPlaybackState = {
  status: FlowPlaybackStatus;
  activeEdgeId: string | null;
  // Фактически пройденный путь нужен, чтобы Previous корректно работал после jump-развилки.
  history: string[];
  // После autoplay выбор продолжает проигрывание; после ручного Next остаётся на паузе.
  resumeAfterChoice: boolean;
};

export const IDLE_FLOW_PLAYBACK: FlowPlaybackState = {
  status: 'idle',
  activeEdgeId: null,
  history: [],
  resumeAfterChoice: false,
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

// Возвращает только валидные переходы вперёд: циклы и битые ссылки не участвуют в playback.
export const getFlowBranchChoices = (
  step: CanvasFlowEdge | undefined,
  steps: CanvasFlowEdge[],
): CanvasFlowBranch[] => {
  if (!step?.data?.flowBranches || step.data.flowBranches.length < 2) {
    return [];
  }

  const currentIndex = steps.findIndex((candidate) => candidate.id === step.id);
  if (currentIndex < 0) return [];

  const seenTargets = new Set<string>();
  const choices = step.data.flowBranches.filter((branch) => {
    const targetIndex = steps.findIndex(
      (candidate) => candidate.id === branch.targetEdgeId,
    );
    const valid =
      branch.label.trim().length > 0 &&
      targetIndex > currentIndex &&
      !seenTargets.has(branch.targetEdgeId);
    if (valid) seenTargets.add(branch.targetEdgeId);
    return valid;
  });

  return choices.length >= 2 ? choices : [];
};

const getLinearNextStep = (activeEdgeId: string, steps: CanvasFlowEdge[]) => {
  const activeIndex = steps.findIndex((step) => step.id === activeEdgeId);
  return activeIndex >= 0 ? steps[activeIndex + 1] : undefined;
};

export const playFlow = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
): FlowPlaybackState => {
  if (steps.length === 0) {
    return IDLE_FLOW_PLAYBACK;
  }
  if (state.status === 'awaiting-choice') {
    return state;
  }

  const activeStepExists = steps.some((step) => step.id === state.activeEdgeId);
  const shouldRestart = state.status === 'finished' || !activeStepExists;

  return {
    status: 'playing',
    activeEdgeId: shouldRestart ? steps[0].id : state.activeEdgeId,
    history: shouldRestart ? [] : state.history,
    resumeAfterChoice: false,
  };
};

export const pauseFlow = (state: FlowPlaybackState): FlowPlaybackState =>
  state.activeEdgeId && state.status !== 'awaiting-choice'
    ? { ...state, status: 'paused', resumeAfterChoice: false }
    : state;

export const advanceFlow = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
): FlowPlaybackState => {
  if (state.status !== 'playing' || !state.activeEdgeId) {
    return state;
  }

  const activeStep = steps.find((step) => step.id === state.activeEdgeId);
  if (!activeStep) {
    return playFlow(IDLE_FLOW_PLAYBACK, steps);
  }

  const choices = getFlowBranchChoices(activeStep, steps);
  if (choices.length >= 2) {
    return {
      ...state,
      status: 'awaiting-choice',
      resumeAfterChoice: true,
    };
  }

  const nextStep = getLinearNextStep(activeStep.id, steps);
  if (!nextStep) {
    return { ...state, status: 'finished', resumeAfterChoice: false };
  }

  return {
    status: 'playing',
    activeEdgeId: nextStep.id,
    history: [...state.history, activeStep.id],
    resumeAfterChoice: false,
  };
};

export const chooseFlowBranch = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
  targetEdgeId: string,
): FlowPlaybackState => {
  if (state.status !== 'awaiting-choice' || !state.activeEdgeId) {
    return state;
  }

  const activeStep = steps.find((step) => step.id === state.activeEdgeId);
  const isAvailable = getFlowBranchChoices(activeStep, steps).some(
    (branch) => branch.targetEdgeId === targetEdgeId,
  );
  if (!isAvailable) return state;

  return {
    status: state.resumeAfterChoice ? 'playing' : 'paused',
    activeEdgeId: targetEdgeId,
    history: [...state.history, state.activeEdgeId],
    resumeAfterChoice: false,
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

  if (direction === -1) {
    if (state.history.length > 0) {
      return {
        status: 'paused',
        activeEdgeId: state.history[state.history.length - 1],
        history: state.history.slice(0, -1),
        resumeAfterChoice: false,
      };
    }

    const activeIndex = steps.findIndex(
      (step) => step.id === state.activeEdgeId,
    );
    const previousIndex = Math.max(0, activeIndex - 1);
    return {
      status: 'paused',
      activeEdgeId: steps[previousIndex].id,
      history: [],
      resumeAfterChoice: false,
    };
  }

  const activeStep =
    steps.find((step) => step.id === state.activeEdgeId) ?? steps[0];
  const choices = getFlowBranchChoices(activeStep, steps);
  if (choices.length >= 2) {
    return {
      ...state,
      status: 'awaiting-choice',
      activeEdgeId: activeStep.id,
      resumeAfterChoice: false,
    };
  }

  const nextStep = getLinearNextStep(activeStep.id, steps);
  if (!nextStep) {
    return {
      ...state,
      status: 'paused',
      activeEdgeId: activeStep.id,
      resumeAfterChoice: false,
    };
  }

  return {
    status: 'paused',
    activeEdgeId: nextStep.id,
    history: [...state.history, activeStep.id],
    resumeAfterChoice: false,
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
    history: [],
    resumeAfterChoice: false,
  };
};

export const reconcileFlowPlayback = (
  state: FlowPlaybackState,
  steps: CanvasFlowEdge[],
): FlowPlaybackState => {
  const stepIds = new Set(steps.map((step) => step.id));
  if (!state.activeEdgeId || !stepIds.has(state.activeEdgeId)) {
    return IDLE_FLOW_PLAYBACK;
  }

  const activeStep = steps.find((step) => step.id === state.activeEdgeId);
  const lostBranchChoices =
    state.status === 'awaiting-choice' &&
    getFlowBranchChoices(activeStep, steps).length < 2;

  return {
    ...state,
    status: lostBranchChoices ? 'paused' : state.status,
    history: state.history.filter((edgeId) => stepIds.has(edgeId)),
    resumeAfterChoice: lostBranchChoices ? false : state.resumeAfterChoice,
  };
};
