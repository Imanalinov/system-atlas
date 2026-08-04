// Подмодуль diagrams: Отвечает за отдельную aside-панель настройки и просмотра шагов progressive flow.

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import { getOrderedFlowEdges } from '@/directions/diagrams/editor/lib/flowPlayback';

type FlowStepsPanelProps = {
  editable: boolean;
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  selectedEdgeId: string | null;
  activePlaybackEdgeId: string | null;
  onSelectStep: (edgeId: string) => void;
  onAddStep: (edgeId: string) => void;
  onPatchStep: (edgeId: string, patch: Partial<CanvasEdgeData>) => void;
  onMoveStep: (edgeId: string, direction: -1 | 1) => void;
  onRemoveStep: (edgeId: string) => void;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
};

const getNodeTitle = (node: CanvasFlowNode) => {
  if (node.type === 'diagramNode') {
    return node.data.title;
  }
  if (node.type === 'textNode' || node.type === 'stickyNode') {
    return node.data.text || node.id;
  }
  return node.id;
};

export function FlowStepsPanel({
  editable,
  nodes,
  edges,
  selectedEdgeId,
  activePlaybackEdgeId,
  onSelectStep,
  onAddStep,
  onPatchStep,
  onMoveStep,
  onRemoveStep,
  onBeginEdit,
  onEndEdit,
}: FlowStepsPanelProps) {
  const { t } = useTranslation('diagrams');
  const nodeTitles = useMemo(
    () => new Map(nodes.map((node) => [node.id, getNodeTitle(node)])),
    [nodes],
  );
  const steps = useMemo(() => getOrderedFlowEdges(edges), [edges]);
  const selectedEdge = selectedEdgeId
    ? edges.find((edge) => edge.id === selectedEdgeId)
    : undefined;
  const canAddSelected =
    editable &&
    !activePlaybackEdgeId &&
    Boolean(selectedEdge) &&
    typeof selectedEdge?.data?.flowOrder !== 'number';

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between px-1">
        <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
          {t('editor.steps')}
        </p>
        <span className="text-muted-foreground text-xs">
          {t('editor.flowSteps', { count: steps.length })}
        </span>
      </div>

      {canAddSelected ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => {
            if (selectedEdgeId) {
              onAddStep(selectedEdgeId);
            }
          }}
        >
          <Plus />
          {t('editor.addSelectedToFlow')}
        </Button>
      ) : null}

      {steps.length === 0 ? (
        <div className="grid gap-2 rounded-lg border border-dashed p-3">
          <p className="text-sm font-medium">{t('editor.flowEmptyTitle')}</p>
          <p className="text-muted-foreground text-xs leading-relaxed">
            {editable
              ? t('editor.flowEmpty')
              : t('editor.flowEmptyReadonly')}
          </p>
          {editable && !selectedEdge ? (
            <p className="text-muted-foreground text-xs leading-relaxed">
              {t('editor.selectArrowForFlow')}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-2">
          {steps.map((edge, index) => {
            const source = nodeTitles.get(edge.source) ?? edge.source;
            const target = nodeTitles.get(edge.target) ?? edge.target;
            const isSelected = edge.id === selectedEdgeId;
            const isPlaybackActive = edge.id === activePlaybackEdgeId;
            const title =
              edge.data?.flowTitle ||
              edge.data?.label ||
              t('editor.flowStepDefault', { number: index + 1 });

            return (
              <div
                key={edge.id}
                className={cn(
                  'grid gap-2 rounded-lg border p-3 transition-colors',
                  (isSelected || isPlaybackActive) &&
                    'border-primary bg-accent/40',
                )}
              >
                <button
                  type="button"
                  className="flex min-w-0 items-center gap-2 text-left"
                  onClick={() => onSelectStep(edge.id)}
                >
                  <span className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {title}
                    </span>
                    <span className="text-muted-foreground block truncate text-[11px]">
                      {source} → {target}
                    </span>
                  </span>
                </button>

                {editable ? (
                  <>
                    <Input
                      value={edge.data?.flowTitle ?? edge.data?.label ?? ''}
                      placeholder={t('editor.flowStepTitle')}
                      className="h-8 text-xs"
                      onFocus={() => onBeginEdit(`flow:${edge.id}:title`)}
                      onBlur={onEndEdit}
                      onChange={(event) =>
                        onPatchStep(edge.id, {
                          flowTitle: event.target.value,
                        })
                      }
                    />
                    <Textarea
                      value={edge.data?.flowDescription ?? ''}
                      placeholder={t('editor.flowStepDescription')}
                      className="min-h-20 resize-y text-xs"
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
                  </>
                ) : edge.data?.flowDescription ? (
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {edge.data.flowDescription}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
