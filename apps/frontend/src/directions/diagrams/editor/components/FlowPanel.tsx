// Подмодуль diagrams: Отвечает за progressive flow поверх существующих связей диаграммы.

import { ArrowDown, ArrowUp, MousePointer2, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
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

type FlowPanelProps = {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  selectedEdgeId: string | null;
  onSelectEdge: (edgeId: string) => void;
  onAddStep: (edgeId: string) => void;
  onPatchStep: (edgeId: string, patch: Partial<CanvasEdgeData>) => void;
  onMoveStep: (edgeId: string, direction: -1 | 1) => void;
  onRemoveStep: (edgeId: string) => void;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
};

export function FlowPanel({
  nodes,
  edges,
  selectedEdgeId,
  onSelectEdge,
  onAddStep,
  onPatchStep,
  onMoveStep,
  onRemoveStep,
  onBeginEdit,
  onEndEdit,
}: FlowPanelProps) {
  const { t } = useTranslation('diagrams');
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
    Boolean(selectedEdge) && typeof selectedEdge?.data?.flowOrder !== 'number';

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between px-1">
        <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
          {t('editor.flow')}
        </p>
        <span className="text-muted-foreground text-[11px]">
          {t('editor.flowSteps', { count: steps.length })}
        </span>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!canAddSelected}
        onClick={() => {
          if (selectedEdgeId) onAddStep(selectedEdgeId);
        }}
      >
        <Plus />
        {t('editor.addSelectedToFlow')}
      </Button>

      {!selectedEdgeId ? (
        <p className="text-muted-foreground px-1 text-xs">
          {t('editor.selectArrowForFlow')}
        </p>
      ) : !canAddSelected &&
        typeof selectedEdge?.data?.flowOrder !== 'number' ? (
        <p className="text-muted-foreground px-1 text-xs">
          {t('editor.selectArrowForFlow')}
        </p>
      ) : null}

      {steps.length === 0 ? (
        <div className="text-muted-foreground grid justify-items-center gap-2 rounded-md border border-dashed px-3 py-6 text-center text-xs">
          <MousePointer2 className="size-4" />
          <p>{t('editor.flowEmpty')}</p>
        </div>
      ) : (
        <div className="grid gap-2">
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
                  onFocus={() => onBeginEdit(`flow:${edge.id}:description`)}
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
      )}
    </div>
  );
}
