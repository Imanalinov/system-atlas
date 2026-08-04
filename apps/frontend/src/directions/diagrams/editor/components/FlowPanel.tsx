// Подмодуль diagrams: Показывает компактное управление playback поверх canvas без настроек шагов.

import {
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
};

export function FlowPanel({
  edges,
  playbackStatus,
  activePlaybackEdgeId,
  onTogglePlayback,
  onStopPlayback,
  onPreviousPlaybackStep,
  onNextPlaybackStep,
}: FlowPanelProps) {
  const { t } = useTranslation('diagrams');
  const steps = useMemo(() => getOrderedFlowEdges(edges), [edges]);
  const activePlaybackIndex = steps.findIndex(
    (edge) => edge.id === activePlaybackEdgeId,
  );
  const activePlaybackStep =
    activePlaybackIndex >= 0 ? steps[activePlaybackIndex] : undefined;
  const isPlaying = playbackStatus === 'playing';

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
        <Button
          type="button"
          variant={activePlaybackStep ? 'secondary' : 'ghost'}
          size="icon"
          className="size-7"
          aria-label={isPlaying ? t('editor.pauseFlow') : t('editor.playFlow')}
          onClick={onTogglePlayback}
        >
          {isPlaying ? <Pause /> : <Play />}
        </Button>
        {activePlaybackStep ? (
          <>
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
            <div className="min-w-0 border-l px-2">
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
