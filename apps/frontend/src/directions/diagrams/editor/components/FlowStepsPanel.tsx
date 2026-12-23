// Подмодуль diagrams: Отвечает за отдельную aside-панель настройки и просмотра шагов progressive flow.

import { ArrowDown, ArrowUp, GitBranch, Plus, Trash2, X } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import { getOrderedFlowEdges } from '@/directions/diagrams/editor/lib/flowPlayback';
import { getFlowStepTargetPresentation } from '@/directions/diagrams/editor/lib/flowStepPresentation';

type FlowStepsPanelProps = {
  editable: boolean;
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  selectedEdgeId: string | null;
  activePlaybackEdgeId: string | null;
  onSelectStep: (edgeId: string) => void;
  onAddStep: (edgeId: string) => void;
  onPatchStep: (edgeId: string, patch: Partial<CanvasEdgeData>) => void;
  onAddBranch: (edgeId: string) => void;
  onAddBranchOption: (edgeId: string) => void;
  onRemoveBranchOption: (edgeId: string, branchId: string) => void;
  onRemoveBranch: (edgeId: string) => void;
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
  onAddBranch,
  onAddBranchOption,
  onRemoveBranchOption,
  onRemoveBranch,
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
            {editable ? t('editor.flowEmpty') : t('editor.flowEmptyReadonly')}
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
            const laterSteps = steps.slice(index + 1);
            const branches = edge.data?.flowBranches ?? [];
            const usedBranchTargets = new Set(
              branches.map((branch) => branch.targetEdgeId),
            );
            const canAddBranch =
              branches.length === 0 && laterSteps.length >= 2;
            const canAddBranchOption = laterSteps.some(
              (step) => !usedBranchTargets.has(step.id),
            );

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
                      onFocus={() => onBeginEdit(`flow:${edge.id}:description`)}
                      onBlur={onEndEdit}
                      onChange={(event) =>
                        onPatchStep(edge.id, {
                          flowDescription: event.target.value,
                        })
                      }
                    />

                    {branches.length >= 2 ? (
                      <div className="grid gap-2 rounded-md border border-dashed p-2">
                        <div className="flex items-center gap-2">
                          <GitBranch className="text-primary size-3.5" />
                          <span className="flex-1 text-xs font-medium">
                            {t('editor.flowBranch')}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6"
                            aria-label={t('editor.removeFlowBranch')}
                            onClick={() => onRemoveBranch(edge.id)}
                          >
                            <X />
                          </Button>
                        </div>

                        <Input
                          value={edge.data?.flowQuestion ?? ''}
                          placeholder={t('editor.flowBranchQuestion')}
                          className="h-8 text-xs"
                          onFocus={() =>
                            onBeginEdit(`flow:${edge.id}:branch-question`)
                          }
                          onBlur={onEndEdit}
                          onChange={(event) =>
                            onPatchStep(edge.id, {
                              flowQuestion: event.target.value,
                            })
                          }
                        />

                        <p className="text-muted-foreground text-[11px] leading-relaxed">
                          {t('editor.flowBranchTargetHint')}
                        </p>

                        <div className="grid gap-2">
                          {branches.map((branch, branchIndex) => {
                            const selectedTargetIndex = laterSteps.findIndex(
                              (step) => step.id === branch.targetEdgeId,
                            );
                            const selectedTarget =
                              selectedTargetIndex >= 0
                                ? laterSteps[selectedTargetIndex]
                                : undefined;
                            const selectedTargetPresentation = selectedTarget
                              ? getFlowStepTargetPresentation({
                                  edge: selectedTarget,
                                  nodeTitles,
                                  defaultTitle: t('editor.flowStepDefault', {
                                    number:
                                      index + selectedTargetIndex + 2,
                                  }),
                                })
                              : undefined;

                            return (
                              <div
                                key={branch.id}
                                className="bg-muted/30 grid gap-1.5 rounded-md p-2"
                              >
                                <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
                                  {t('editor.flowBranchOptionNumber', {
                                    number: branchIndex + 1,
                                  })}
                                </span>
                                <div className="flex gap-1.5">
                                  <Input
                                    value={branch.label}
                                    placeholder={t(
                                      'editor.flowBranchOptionLabel',
                                    )}
                                    className="h-8 min-w-0 text-xs"
                                    onFocus={() =>
                                      onBeginEdit(
                                        `flow:${edge.id}:branch:${branch.id}:label`,
                                      )
                                    }
                                    onBlur={onEndEdit}
                                    onChange={(event) =>
                                      onPatchStep(edge.id, {
                                        flowBranches: branches.map(
                                          (candidate) =>
                                            candidate.id === branch.id
                                              ? {
                                                  ...candidate,
                                                  label: event.target.value,
                                                }
                                              : candidate,
                                        ),
                                      })
                                    }
                                  />
                                  {branches.length > 2 ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="size-8 shrink-0"
                                      aria-label={t(
                                        'editor.removeFlowBranchOption',
                                      )}
                                      onClick={() =>
                                        onRemoveBranchOption(edge.id, branch.id)
                                      }
                                    >
                                      <Trash2 />
                                    </Button>
                                  ) : null}
                                </div>

                                <span className="text-muted-foreground text-[10px] font-medium">
                                  {t('editor.flowBranchTarget')}
                                </span>
                                <Select
                                  value={branch.targetEdgeId}
                                  onOpenChange={(open) => {
                                    if (open) {
                                      onBeginEdit(
                                        `flow:${edge.id}:branch:${branch.id}:target`,
                                      );
                                    } else {
                                      onEndEdit();
                                    }
                                  }}
                                  onValueChange={(targetEdgeId) =>
                                    onPatchStep(edge.id, {
                                      flowBranches: branches.map((candidate) =>
                                        candidate.id === branch.id
                                          ? { ...candidate, targetEdgeId }
                                          : candidate,
                                      ),
                                    })
                                  }
                                >
                                  <SelectTrigger className="w-full" size="sm">
                                    <SelectValue
                                      placeholder={t('editor.flowBranchTarget')}
                                    >
                                      {selectedTargetPresentation
                                        ? `${selectedTargetPresentation.heading} · ${
                                            selectedTargetPresentation.route
                                          }`
                                        : undefined}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent>
                                    {laterSteps.map((target, targetIndex) => {
                                      const targetPresentation =
                                        getFlowStepTargetPresentation({
                                          edge: target,
                                          nodeTitles,
                                          defaultTitle: t(
                                            'editor.flowStepDefault',
                                            {
                                              number: index + targetIndex + 2,
                                            },
                                          ),
                                        });
                                      const usedByAnotherBranch = branches.some(
                                        (candidate) =>
                                          candidate.id !== branch.id &&
                                          candidate.targetEdgeId === target.id,
                                      );
                                      return (
                                        <SelectItem
                                          key={target.id}
                                          value={target.id}
                                          textValue={
                                            targetPresentation.searchText
                                          }
                                          disabled={usedByAnotherBranch}
                                          className="py-2"
                                        >
                                          <span className="grid min-w-0 gap-0.5">
                                            <span className="truncate font-medium">
                                              {targetPresentation.heading}
                                            </span>
                                            <span className="text-muted-foreground truncate text-xs">
                                              {targetPresentation.route}
                                            </span>
                                          </span>
                                        </SelectItem>
                                      );
                                    })}
                                  </SelectContent>
                                </Select>
                              </div>
                            );
                          })}
                        </div>

                        {canAddBranchOption ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="w-full"
                            onClick={() => onAddBranchOption(edge.id)}
                          >
                            <Plus />
                            {t('editor.addFlowBranchOption')}
                          </Button>
                        ) : null}
                      </div>
                    ) : canAddBranch ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => onAddBranch(edge.id)}
                      >
                        <GitBranch />
                        {t('editor.addFlowBranch')}
                      </Button>
                    ) : null}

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
                ) : (
                  <div className="grid gap-2">
                    {edge.data?.flowDescription ? (
                      <p className="text-muted-foreground text-xs leading-relaxed">
                        {edge.data.flowDescription}
                      </p>
                    ) : null}
                    {branches.length >= 2 ? (
                      <div className="grid gap-1 rounded-md border border-dashed p-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium">
                          <GitBranch className="text-primary size-3.5" />
                          {edge.data?.flowQuestion ||
                            t('editor.flowBranchQuestionFallback')}
                        </span>
                        {branches.map((branch, branchIndex) => (
                          <span
                            key={branch.id}
                            className="text-muted-foreground text-[11px]"
                          >
                            {branch.label ||
                              t('editor.flowBranchOptionDefault', {
                                number: branchIndex + 1,
                              })}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
