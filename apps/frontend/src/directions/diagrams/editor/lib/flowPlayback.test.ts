// Проверяет порядок шагов и переходы временного состояния проигрывания Flow.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';
import {
  IDLE_FLOW_PLAYBACK,
  advanceFlow,
  getOrderedFlowEdges,
  moveFlowPlayback,
  pauseFlow,
  playFlow,
  reconcileFlowPlayback,
  selectFlowPlaybackStep,
} from './flowPlayback';

const edge = (id: string, flowOrder?: number): CanvasFlowEdge => ({
  id,
  type: 'labeled',
  source: `${id}-source`,
  target: `${id}-target`,
  data: { flowOrder },
});

describe('flowPlayback', () => {
  const steps = [edge('second', 2), edge('unused'), edge('first', 1)];
  const ordered = getOrderedFlowEdges(steps);

  it('keeps only flow edges in their configured order', () => {
    expect(ordered.map((step) => step.id)).toEqual(['first', 'second']);
  });

  it('starts from the first step, pauses, and resumes the same step', () => {
    const playing = playFlow(IDLE_FLOW_PLAYBACK, ordered);
    const paused = pauseFlow(playing);

    expect(playing).toEqual({
      status: 'playing',
      activeEdgeId: 'first',
    });
    expect(paused.status).toBe('paused');
    expect(playFlow(paused, ordered)).toEqual(playing);
  });

  it('advances once per tick and finishes on the final step without looping', () => {
    const first = playFlow(IDLE_FLOW_PLAYBACK, ordered);
    const second = advanceFlow(first, ordered);
    const finished = advanceFlow(second, ordered);

    expect(second).toEqual({
      status: 'playing',
      activeEdgeId: 'second',
    });
    expect(finished).toEqual({
      status: 'finished',
      activeEdgeId: 'second',
    });
    expect(playFlow(finished, ordered)).toEqual(first);
  });

  it('supports manual previous, next, and direct step selection', () => {
    const first = playFlow(IDLE_FLOW_PLAYBACK, ordered);
    const second = moveFlowPlayback(pauseFlow(first), ordered, 1);

    expect(second).toEqual({
      status: 'paused',
      activeEdgeId: 'second',
    });
    expect(moveFlowPlayback(second, ordered, -1).activeEdgeId).toBe('first');
    expect(selectFlowPlaybackStep(first, ordered, 'second')).toEqual({
      status: 'playing',
      activeEdgeId: 'second',
    });
  });

  it('stops when the active edge is removed from Flow', () => {
    expect(
      reconcileFlowPlayback(
        { status: 'paused', activeEdgeId: 'first' },
        [edge('second', 1)],
      ),
    ).toEqual(IDLE_FLOW_PLAYBACK);
  });
});
