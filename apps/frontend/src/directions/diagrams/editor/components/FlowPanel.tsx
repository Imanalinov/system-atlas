// Подмодуль diagrams: Показывает компактное управление playback поверх canvas без настроек шагов.

import {
  GitBranch,
  ListOrdered,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
} from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';
import {
  getFlowBranchChoices,
  getOrderedFlowEdges,
  type FlowPlaybackStatus,
} from '@/directions/diagrams/editor/lib/flowPlayback';

type FlowPanelProps = {
  edges: CanvasFlowEdge[];
  playbackStatus: FlowPlaybackStatus;
  activePlaybackEdgeId: string | null;
  onTogglePlayback: () => void;
  onStopPlayback: () => void;
  onPreviousPlaybackStep: () => void;
  onNextPlaybackStep: () => void;
  onChoosePlaybackBranch: (targetEdgeId: string) => void;
};

export function FlowPanel({
  edges,
  playbackStatus,
  activePlaybackEdgeId,
  onTogglePlayback,
  onStopPlayback,
  onPreviousPlaybackStep,
  onNextPlaybackStep,
  onChoosePlaybackBranch,
}: FlowPanelProps) {
  const { t } = useTranslation('diagrams');
  const steps = useMemo(() => getOrderedFlowEdges(edges), [edges]);
  const activePlaybackIndex = steps.findIndex(
    (edge) => edge.id === activePlaybackEdgeId,
  );
  const activePlaybackStep =
    activePlaybackIndex >= 0 ? steps[activePlaybackIndex] : undefined;
  const isPlaying = playbackStatus === 'playing';
  const isAwaitingChoice = playbackStatus === 'awaiting-choice';
  const branchChoices = isAwaitingChoice
    ? getFlowBranchChoices(activePlaybackStep, steps)
    : [];

  if (steps.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-center">
      <div className="bg-background/95 pointer-events-auto flex min-w-0 max-w-full items-center gap-1 rounded-lg border p-1 shadow-lg backdrop-blur">
        <span className="text-muted-foreground flex shrink-0 items-center gap-1.5 px-2 text-xs">
          <ListOrdered className="size-3.5" />
          {t('editor.flow')}
        </span>

        {activePlaybackStep ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            disabled={activePlaybackIndex === 0}
            aria-label={t('editor.previousFlowStep')}
            onClick={onPreviousPlaybackStep}
          >
            <SkipBack />
          </Button>
        ) : null}
        {isAwaitingChoice ? (
          <div className="flex min-w-0 items-center gap-2 border-l px-2">
            <GitBranch className="text-primary size-4 shrink-0" />
            <div className="grid min-w-0 gap-1.5">
              <strong className="truncate text-xs font-medium">
                {activePlaybackStep?.data?.flowQuestion ||
                  t('editor.flowBranchQuestionFallback')}
              </strong>
              <div className="flex flex-wrap gap-1.5">
                {branchChoices.map((branch) => (
                  <Button
                    key={branch.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-7"
                    onClick={() => onChoosePlaybackBranch(branch.targetEdgeId)}
                  >
                    {branch.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant={activePlaybackStep ? 'secondary' : 'ghost'}
            size="icon"
            className="size-7"
            aria-label={
              isPlaying ? t('editor.pauseFlow') : t('editor.playFlow')
            }
            onClick={onTogglePlayback}
          >
            {isPlaying ? <Pause /> : <Play />}
          </Button>
        )}
        {activePlaybackStep ? (
          <>
            {!isAwaitingChoice ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={activePlaybackIndex === steps.length - 1}
                aria-label={t('editor.nextFlowStep')}
                onClick={onNextPlaybackStep}
              >
                <SkipForward />
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label={t('editor.stopFlow')}
              onClick={onStopPlayback}
            >
              <Square />
            </Button>
            <div
              className={
                isAwaitingChoice ? 'min-w-0 px-2' : 'min-w-0 border-l px-2'
              }
            >
              <span className="text-muted-foreground block text-[10px] font-medium tracking-wide uppercase">
                {t('editor.flowStepProgress', {
                  current: activePlaybackIndex + 1,
                  total: steps.length,
                })}
              </span>
              <strong className="block max-w-64 truncate text-xs font-medium">
                {activePlaybackStep.data?.flowTitle ||
                  activePlaybackStep.data?.label ||
                  t('editor.flowStepDefault', {
                    number: activePlaybackIndex + 1,
                  })}
              </strong>
            </div>
          </>
        ) : (
          <span className="text-muted-foreground border-l px-2 text-xs">
            {t('editor.flowSteps', { count: steps.length })}
          </span>
        )}
      </div>
    </div>
  );
}
