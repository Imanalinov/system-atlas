// Проверяет линейное проигрывание, явный выбор ветки и возврат по фактически пройденному пути.

import { describe, expect, it } from 'vitest';
import type {
  CanvasFlowBranch,
  CanvasFlowEdge,
} from '@/directions/diagrams/core/model/editor';
import {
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
} from './flowPlayback';

const edge = (
  id: string,
  flowOrder?: number,
  flowBranches?: CanvasFlowBranch[],
): CanvasFlowEdge => ({
  id,
  type: 'labeled',
  source: `${id}-source`,
  target: `${id}-target`,
  data: { flowOrder, flowBranches },
});

const branch = (
  id: string,
  label: string,
  targetEdgeId: string,
): CanvasFlowBranch => ({ id, label, targetEdgeId });

describe('flowPlayback', () => {
  const steps = [edge('second', 2), edge('unused'), edge('first', 1)];
  const ordered = getOrderedFlowEdges(steps);

  it('keeps only flow edges in their configured order', () => {
    expect(ordered.map((step) => step.id)).toEqual(['first', 'second']);
  });

  it('starts from the first step, pauses, and resumes the same step', () => {
    const playing = playFlow(IDLE_FLOW_PLAYBACK, ordered);
    const paused = pauseFlow(playing);

    expect(playing).toMatchObject({
      status: 'playing',
      activeEdgeId: 'first',
      history: [],
    });
    expect(paused.status).toBe('paused');
    expect(playFlow(paused, ordered)).toMatchObject({
      status: 'playing',
      activeEdgeId: 'first',
    });
  });

  it('advances once per tick and finishes on the final step without looping', () => {
    const first = playFlow(IDLE_FLOW_PLAYBACK, ordered);
    const second = advanceFlow(first, ordered);
    const finished = advanceFlow(second, ordered);

    expect(second).toMatchObject({
      status: 'playing',
      activeEdgeId: 'second',
      history: ['first'],
    });
    expect(finished).toMatchObject({
      status: 'finished',
      activeEdgeId: 'second',
    });
    expect(playFlow(finished, ordered)).toMatchObject({
      status: 'playing',
      activeEdgeId: 'first',
      history: [],
    });
  });

  it('pauses autoplay at a branch and follows the selected option', () => {
    const branchingSteps = [
      edge('create', 1, [
        branch('with-3ds', '3DS is required', 'three-ds'),
        branch('without-3ds', 'Continue without 3DS', 'authorize'),
      ]),
      edge('three-ds', 2),
      edge('authorize', 3),
    ];
    const choosing = advanceFlow(
      playFlow(IDLE_FLOW_PLAYBACK, branchingSteps),
      branchingSteps,
    );

    expect(choosing).toMatchObject({
      status: 'awaiting-choice',
      activeEdgeId: 'create',
      resumeAfterChoice: true,
    });
    expect(
      chooseFlowBranch(choosing, branchingSteps, 'authorize'),
    ).toMatchObject({
      status: 'playing',
      activeEdgeId: 'authorize',
      history: ['create'],
    });
  });

  it('returns to the branch and allows a different choice', () => {
    const branchingSteps = [
      edge('create', 1, [
        branch('with-3ds', '3DS is required', 'three-ds'),
        branch('without-3ds', 'Continue without 3DS', 'authorize'),
      ]),
      edge('three-ds', 2),
      edge('authorize', 3),
    ];
    const choosing = moveFlowPlayback(
      {
        ...IDLE_FLOW_PLAYBACK,
        status: 'paused',
        activeEdgeId: 'create',
      },
      branchingSteps,
      1,
    );
    const withoutThreeDs = chooseFlowBranch(
      choosing,
      branchingSteps,
      'authorize',
    );
    const backAtChoice = moveFlowPlayback(withoutThreeDs, branchingSteps, -1);
    const choosingAgain = moveFlowPlayback(backAtChoice, branchingSteps, 1);

    expect(backAtChoice).toMatchObject({
      status: 'paused',
      activeEdgeId: 'create',
      history: [],
    });
    expect(
      chooseFlowBranch(choosingAgain, branchingSteps, 'three-ds'),
    ).toMatchObject({
      status: 'paused',
      activeEdgeId: 'three-ds',
      history: ['create'],
    });
  });

  it('ignores dangling, duplicate, and backward branch targets', () => {
    const branchingSteps = [
      edge('first', 1),
      edge('branch', 2, [
        branch('back', 'Back', 'first'),
        branch('missing', 'Missing', 'missing'),
        branch('forward', 'Forward', 'last'),
        branch('duplicate', 'Duplicate', 'last'),
      ]),
      edge('last', 3),
    ];

    expect(getFlowBranchChoices(branchingSteps[1], branchingSteps)).toEqual([]);
  });

  it('supports manual next and direct step selection', () => {
    const first = playFlow(IDLE_FLOW_PLAYBACK, ordered);
    const second = moveFlowPlayback(pauseFlow(first), ordered, 1);
    const selectedFromIdle = selectFlowPlaybackStep(
      IDLE_FLOW_PLAYBACK,
      ordered,
      'second',
    );

    expect(second).toMatchObject({
      status: 'paused',
      activeEdgeId: 'second',
      history: ['first'],
    });
    expect(moveFlowPlayback(second, ordered, -1).activeEdgeId).toBe('first');
    expect(selectedFromIdle).toMatchObject({
      status: 'paused',
      activeEdgeId: 'second',
      history: [],
    });
    expect(selectFlowPlaybackStep(first, ordered, 'second')).toMatchObject({
      status: 'playing',
      activeEdgeId: 'second',
      history: [],
    });
  });

  it('stops when the active edge is removed from Flow', () => {
    expect(
      reconcileFlowPlayback(
        {
          status: 'paused',
          activeEdgeId: 'first',
          history: [],
          resumeAfterChoice: false,
        },
        [edge('second', 1)],
      ),
    ).toEqual(IDLE_FLOW_PLAYBACK);
  });

  it('leaves choice mode when the active branching configuration becomes invalid', () => {
    expect(
      reconcileFlowPlayback(
        {
          status: 'awaiting-choice',
          activeEdgeId: 'first',
          history: [],
          resumeAfterChoice: true,
        },
        [edge('first', 1), edge('second', 2)],
      ),
    ).toMatchObject({
      status: 'paused',
      activeEdgeId: 'first',
      resumeAfterChoice: false,
    });
  });
});
