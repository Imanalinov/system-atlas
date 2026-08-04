// Подмодуль diagrams: Показывает progressive flow контекстно поверх canvas и раскрывает редактирование шагов.

import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ListOrdered,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { cn } from '@/shared/lib/utils';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import type { FlowPlaybackStatus } from '@/directions/diagrams/editor/lib/flowPlayback';

type FlowPanelProps = {
  editable: boolean;
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  selectedEdgeId: string | null;
  playbackStatus: FlowPlaybackStatus;
  activePlaybackEdgeId: string | null;
  onSelectEdge: (edgeId: string) => void;
  onAddStep: (edgeId: string) => void;
  onPatchStep: (edgeId: string, patch: Partial<CanvasEdgeData>) => void;
  onMoveStep: (edgeId: string, direction: -1 | 1) => void;
  onRemoveStep: (edgeId: string) => void;
  onTogglePlayback: () => void;
  onStopPlayback: () => void;
  onPreviousPlaybackStep: () => void;
  onNextPlaybackStep: () => void;
  onSelectPlaybackStep: (edgeId: string) => void;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
};

export function FlowPanel({
  editable,
  nodes,
  edges,
  selectedEdgeId,
  playbackStatus,
  activePlaybackEdgeId,
  onSelectEdge,
  onAddStep,
  onPatchStep,
  onMoveStep,
  onRemoveStep,
  onTogglePlayback,
  onStopPlayback,
  onPreviousPlaybackStep,
  onNextPlaybackStep,
  onSelectPlaybackStep,
  onBeginEdit,
  onEndEdit,
}: FlowPanelProps) {
  const { t } = useTranslation('diagrams');
  const [expanded, setExpanded] = useState(false);
  const nodeTitles = useMemo(
    () =>
      new Map(
        nodes.map((node): [string, string] => {
          if (node.type === 'diagramNode') {
            return [node.id, node.data.title];
          }
          if (node.type === 'textNode' || node.type === 'stickyNode') {
            return [node.id, node.data.text || node.id];
          }
          return [node.id, node.id];
        }),
      ),
    [nodes],
  );
  const steps = useMemo(
    () =>
      edges
        .filter((edge) => typeof edge.data?.flowOrder === 'number')
        .sort(
          (left, right) =>
            (left.data?.flowOrder ?? 0) - (right.data?.flowOrder ?? 0),
        ),
    [edges],
  );
  const selectedEdge = selectedEdgeId
    ? edges.find((edge) => edge.id === selectedEdgeId)
    : undefined;
  const canAddSelected =
    editable &&
    !activePlaybackEdgeId &&
    Boolean(selectedEdge) &&
    typeof selectedEdge?.data?.flowOrder !== 'number';
  const activePlaybackIndex = steps.findIndex(
    (edge) => edge.id === activePlaybackEdgeId,
  );
  const activePlaybackStep =
    activePlaybackIndex >= 0 ? steps[activePlaybackIndex] : undefined;
  const isPlaying = playbackStatus === 'playing';

  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-center">
      <div className="pointer-events-auto relative flex min-w-0 max-w-full items-center gap-1 rounded-lg border bg-background/95 p-1 shadow-lg backdrop-blur">
        <span className="text-muted-foreground flex shrink-0 items-center gap-1.5 px-2 text-xs">
          <ListOrdered className="size-3.5" />
          {t('editor.flow')}
        </span>

        {steps.length > 0 ? (
          <div className="flex shrink-0 items-center gap-0.5 border-r pr-1">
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
              aria-label={
                isPlaying ? t('editor.pauseFlow') : t('editor.playFlow')
              }
              onClick={() => {
                setExpanded(false);
                onTogglePlayback();
              }}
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
              </>
            ) : null}
          </div>
        ) : null}

        {steps.length > 0 ? (
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
            {steps.map((edge, index) => (
              <button
                key={edge.id}
                type="button"
                onClick={() =>
                  activePlaybackEdgeId || !editable
                    ? onSelectPlaybackStep(edge.id)
                    : onSelectEdge(edge.id)
                }
                className={cn(
                  'shrink-0 rounded-md px-2 py-1.5 text-xs transition-colors',
                  edge.id === activePlaybackEdgeId ||
                    (!activePlaybackEdgeId && edge.id === selectedEdgeId)
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
                )}
              >
                {index + 1}.{' '}
                {edge.data?.flowTitle ||
                  edge.data?.label ||
                  t('editor.flowStepDefault', { number: index + 1 })}
              </button>
            ))}
          </div>
        ) : null}

        {canAddSelected ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => {
              if (selectedEdgeId) {
                onAddStep(selectedEdgeId);
                setExpanded(true);
              }
            }}
          >
            <Plus />
            {t('editor.addSelectedToFlow')}
          </Button>
        ) : null}

        {editable && steps.length > 0 && !activePlaybackEdgeId ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 shrink-0"
            aria-label={
              expanded
                ? t('editor.collapseFlow')
                : t('editor.expandFlow')
            }
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? <ChevronUp /> : <ChevronDown />}
          </Button>
        ) : null}

        {editable && expanded && steps.length > 0 ? (
          <div className="absolute top-full left-1/2 mt-2 grid max-h-[min(32rem,70vh)] w-72 -translate-x-1/2 gap-2 overflow-auto rounded-lg border bg-background p-2 shadow-lg">
            <div className="flex items-center justify-between px-1">
              <span className="text-muted-foreground text-xs">
                {t('editor.flowSteps', { count: steps.length })}
              </span>
            </div>
            {steps.map((edge, index) => {
              const source = nodeTitles.get(edge.source) ?? edge.source;
              const target = nodeTitles.get(edge.target) ?? edge.target;
              const isSelected = edge.id === selectedEdgeId;

              return (
                <div
                  key={edge.id}
                  className={cn(
                    'grid gap-2 rounded-md border p-2 transition-colors',
                    isSelected && 'border-primary bg-accent/40',
                  )}
                >
                  <button
                    type="button"
                    className="flex min-w-0 items-center gap-2 text-left"
                    onClick={() => onSelectEdge(edge.id)}
                  >
                    <span className="bg-primary text-primary-foreground flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold">
                      {index + 1}
                    </span>
                    <span className="text-muted-foreground min-w-0 truncate text-[11px]">
                      {source} → {target}
                    </span>
                  </button>

                  <Input
                    value={edge.data?.flowTitle ?? edge.data?.label ?? ''}
                    placeholder={t('editor.flowStepTitle')}
                    className="h-8 text-xs"
                    onFocus={() => onBeginEdit(`flow:${edge.id}:title`)}
                    onBlur={onEndEdit}
                    onChange={(event) =>
                      onPatchStep(edge.id, { flowTitle: event.target.value })
                    }
                  />
                  <Textarea
                    value={edge.data?.flowDescription ?? ''}
                    placeholder={t('editor.flowStepDescription')}
                    className="min-h-14 resize-none text-xs"
                    onFocus={() =>
                      onBeginEdit(`flow:${edge.id}:description`)
                    }
                    onBlur={onEndEdit}
                    onChange={(event) =>
                      onPatchStep(edge.id, {
                        flowDescription: event.target.value,
                      })
                    }
                  />

                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      disabled={index === 0}
                      aria-label={t('editor.moveFlowStepUp')}
                      onClick={() => onMoveStep(edge.id, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      disabled={index === steps.length - 1}
                      aria-label={t('editor.moveFlowStepDown')}
                      onClick={() => onMoveStep(edge.id, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-destructive size-7"
                      aria-label={t('editor.removeFlowStep')}
                      onClick={() => onRemoveStep(edge.id)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {activePlaybackStep ? (
          <div
            className="bg-background absolute top-full left-1/2 mt-2 grid w-80 max-w-[calc(100vw-2rem)] -translate-x-1/2 gap-1 rounded-lg border p-3 shadow-lg"
            aria-live="polite"
          >
            <span className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
              {t('editor.flowStepProgress', {
                current: activePlaybackIndex + 1,
                total: steps.length,
              })}
            </span>
            <strong className="text-sm font-medium">
              {activePlaybackStep.data?.flowTitle ||
                activePlaybackStep.data?.label ||
                t('editor.flowStepDefault', {
                  number: activePlaybackIndex + 1,
                })}
            </strong>
            {activePlaybackStep.data?.flowDescription ? (
              <p className="text-muted-foreground text-xs leading-relaxed">
                {activePlaybackStep.data.flowDescription}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
