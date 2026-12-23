// Подмодуль diagrams: Отвечает за правую панель свойств редактора: настройки выбранного блока/текста/стикера/связи
// или сводку группового выбора. Рендерится только когда есть выбор.

import { ArrowLeftRight, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { useTheme } from '@/shared/ui/theme-provider';
import { BlockFieldsForm } from '@/directions/diagrams/block-presets/components/BlockFieldsForm';
import { DEFAULT_TEXT_FONT_SIZE } from '@/directions/diagrams/canvas/components/nodes/TextNode';
import {
  DEFAULT_STICKY_COLOR,
  STICKY_COLORS,
  STICKY_COLOR_KEYS,
} from '@/directions/diagrams/canvas/config/stickyColors';
import {
  EDGE_COLOR_KEYS,
  resolveEdgeColor,
} from '@/directions/diagrams/canvas/config/edgeColors';
import {
  DEFAULT_FRAME_COLOR,
  FRAME_COLOR_KEYS,
} from '@/directions/diagrams/core/model/diagramMetadata';
import { FRAME_COLORS } from '@/directions/diagrams/canvas/config/frameColors';
import {
  addFrameLane,
  createDefaultFrameLanes,
  MIN_FRAME_LANES,
  removeFrameLane,
} from '@/directions/diagrams/canvas/config/frameLanes';
import {
  EDGE_MARKER_KINDS,
  kindToMarker,
  markerToKind,
  type EdgeMarkerKind,
} from '@/directions/diagrams/core/model/edgeMarkers';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
  CanvasFrameData,
  FrameLayout,
  CanvasNodeData,
  CanvasStickyData,
  CanvasTextData,
  TextAlign,
} from '@/directions/diagrams/core/model/editor';
import type {
  NodeAlignAction,
  NodeDistributeAxis,
  NodeEqualSize,
} from '@/directions/diagrams/editor/lib/nodeLayout';
import {
  nodeMinimumSize,
  type NodeGeometryPatch,
} from '@/directions/diagrams/canvas/config/nodeGeometry';

type GeometryInputProps = {
  label: string;
  value?: number;
  min?: number;
  disabled: boolean;
  onBegin: () => void;
  onChange: (value: number) => void;
  onEnd: () => void;
};

function GeometryInput({
  label,
  value,
  min,
  disabled,
  onBegin,
  onChange,
  onEnd,
}: GeometryInputProps) {
  const [draft, setDraft] = useState(value === undefined ? '' : String(value));
  const focusedRef = useRef(false);
  // blur срабатывает раньше, чем применится сброшенный draft, поэтому отмену помечаем явно.
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(value === undefined ? '' : String(value));
    }
  }, [value]);

  return (
    <label className="grid gap-1">
      <span className="text-muted-foreground text-[10px] font-medium uppercase">
        {label}
      </span>
      <Input
        type="number"
        step="1"
        min={min}
        value={draft}
        disabled={disabled}
        className="h-8"
        onFocus={() => {
          focusedRef.current = true;
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          focusedRef.current = false;
          const cancelled = cancelledRef.current;
          cancelledRef.current = false;
          const parsed = Number(draft);
          if (!cancelled && draft.trim() !== '' && Number.isFinite(parsed)) {
            if (parsed !== value) {
              onBegin();
              onChange(parsed);
            }
          } else {
            setDraft(value === undefined ? '' : String(value));
          }
          onEnd();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          }
          if (event.key === 'Escape') {
            cancelledRef.current = true;
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

type PropertiesPanelProps = {
  editable: boolean;
  totalSelected: number;
  isGroupSelection: boolean;
  canAlignSelection: boolean;
  canDistributeSelection: boolean;
  canArrangeFlowSelection: boolean;
  selectedNode?: CanvasFlowNode;
  selectedEdge?: CanvasFlowEdge;
  selectedPreset?: BlockPreset;
  onDeleteSelected: () => void;
  onUpdateNode: (patch: Partial<CanvasNodeData>) => void;
  onUpdateNodeField: (key: string, value: unknown) => void;
  onUpdateNodeGeometry: (patch: NodeGeometryPatch) => void;
  onUpdateTextNode: (patch: Partial<CanvasTextData>) => void;
  onUpdateStickyNode: (patch: Partial<CanvasStickyData>) => void;
  onUpdateFrameNode: (patch: Partial<CanvasFrameData>) => void;
  onAlignSelected: (action: NodeAlignAction) => void;
  onDistributeSelected: (axis: NodeDistributeAxis) => void;
  onEqualizeSelected: (dimension: NodeEqualSize) => void;
  onArrangeSelectedFlow: () => void;
  onUpdateEdgeLabel: (label: string) => void;
  onPatchEdge: (patch: Partial<CanvasFlowEdge>) => void;
  onPatchEdgeData: (patch: Partial<CanvasEdgeData>) => void;
  onSwapEdgeDirection: () => void;
  onSetEdgeAutoAttach: (enabled: boolean) => void;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
};

export function PropertiesPanel({
  editable,
  totalSelected,
  isGroupSelection,
  canAlignSelection,
  canDistributeSelection,
  canArrangeFlowSelection,
  selectedNode,
  selectedEdge,
  selectedPreset,
  onDeleteSelected,
  onUpdateNode,
  onUpdateNodeField,
  onUpdateNodeGeometry,
  onUpdateTextNode,
  onUpdateStickyNode,
  onUpdateFrameNode,
  onAlignSelected,
  onDistributeSelected,
  onEqualizeSelected,
  onArrangeSelectedFlow,
  onUpdateEdgeLabel,
  onPatchEdge,
  onPatchEdgeData,
  onSwapEdgeDirection,
  onSetEdgeAutoAttach,
  onBeginEdit,
  onEndEdit,
}: PropertiesPanelProps) {
  const { t } = useTranslation('diagrams');
  // Свотчи цвета линии показываются конкретным цветом текущей темы.
  const { resolvedTheme } = useTheme();

  if (!selectedNode && !selectedEdge && !isGroupSelection) {
    return null;
  }

  // Узкие проекции выбранной ноды по типу: панель рисует свой набор полей под каждый тип.
  const selectedBlockNode =
    selectedNode?.type === 'diagramNode' ? selectedNode : undefined;
  const selectedTextNode =
    selectedNode?.type === 'textNode' ? selectedNode : undefined;
  const selectedStickyNode =
    selectedNode?.type === 'stickyNode' ? selectedNode : undefined;
  const selectedFrameNode =
    selectedNode?.type === 'frameNode' ? selectedNode : undefined;
  const minimumSize = selectedNode ? nodeMinimumSize(selectedNode) : null;
  const selectedWidth =
    selectedNode?.width ??
    (selectedNode?.measured?.width === undefined
      ? undefined
      : Math.round(selectedNode.measured.width));
  const selectedHeight =
    selectedNode?.height ??
    (selectedNode?.measured?.height === undefined
      ? undefined
      : Math.round(selectedNode.measured.height));

  // Локализованная подпись маркера конца связи (literal-ключи для типизированного t).
  const markerLabel = (kind: EdgeMarkerKind) => {
    switch (kind) {
      case 'none':
        return t('editor.markerNone');
      case 'arrow':
        return t('editor.markerArrow');
      case 'arrowclosed':
        return t('editor.markerArrowClosed');
    }
  };

  return (
    <aside className="w-64 shrink-0 overflow-auto border-l p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
          {isGroupSelection ? t('editor.selection') : t('editor.inspector')}
        </p>
        {editable ? (
          <Button
            variant="ghost"
            size="icon"
            type="button"
            onClick={onDeleteSelected}
            aria-label={t('editor.deleteSelected')}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 />
          </Button>
        ) : null}
      </div>

      {selectedNode && !isGroupSelection ? (
        <div className="mb-4 grid gap-2 border-b pb-4">
          <Label>{t('editor.geometry')}</Label>
          <div className="grid grid-cols-2 gap-2">
            <GeometryInput
              label="X"
              value={selectedNode.position.x}
              disabled={!editable}
              onBegin={() => onBeginEdit(`node:${selectedNode.id}:x`)}
              onChange={(x) => onUpdateNodeGeometry({ x })}
              onEnd={onEndEdit}
            />
            <GeometryInput
              label="Y"
              value={selectedNode.position.y}
              disabled={!editable}
              onBegin={() => onBeginEdit(`node:${selectedNode.id}:y`)}
              onChange={(y) => onUpdateNodeGeometry({ y })}
              onEnd={onEndEdit}
            />
            {minimumSize ? (
              <>
                <GeometryInput
                  label={t('editor.widthShort')}
                  value={selectedWidth}
                  min={minimumSize.width}
                  disabled={!editable}
                  onBegin={() => onBeginEdit(`node:${selectedNode.id}:width`)}
                  onChange={(width) => onUpdateNodeGeometry({ width })}
                  onEnd={onEndEdit}
                />
                <GeometryInput
                  label={t('editor.heightShort')}
                  value={selectedHeight}
                  min={minimumSize.height}
                  disabled={!editable}
                  onBegin={() => onBeginEdit(`node:${selectedNode.id}:height`)}
                  onChange={(height) => onUpdateNodeGeometry({ height })}
                  onEnd={onEndEdit}
                />
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {isGroupSelection ? (
        <div className="grid gap-4">
          <p className="text-muted-foreground text-sm">
            {t('editor.selectedCount', { count: totalSelected })}
          </p>
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!editable || !canArrangeFlowSelection}
            onClick={onArrangeSelectedFlow}
          >
            {t('editor.arrangeFlow')}
          </Button>
          <div className="grid gap-2">
            <Label>{t('editor.layoutAlign')}</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['left', 'editor.alignLeft'],
                  ['center', 'editor.alignCenter'],
                  ['right', 'editor.alignRight'],
                  ['top', 'editor.alignTop'],
                  ['middle', 'editor.alignMiddle'],
                  ['bottom', 'editor.alignBottom'],
                ] as const
              ).map(([action, label]) => (
                <Button
                  key={action}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!editable || !canAlignSelection}
                  onClick={() => onAlignSelected(action)}
                  className="px-2 text-xs"
                >
                  {t(label)}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <Label>{t('editor.layoutDistribute')}</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['horizontal', 'editor.distributeHorizontal'],
                  ['vertical', 'editor.distributeVertical'],
                ] as const
              ).map(([axis, label]) => (
                <Button
                  key={axis}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!editable || !canDistributeSelection}
                  onClick={() => onDistributeSelected(axis)}
                  className="px-2 text-xs"
                >
                  {t(label)}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <Label>{t('editor.layoutEqualSize')}</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['width', 'editor.equalWidth'],
                  ['height', 'editor.equalHeight'],
                ] as const
              ).map(([dimension, label]) => (
                <Button
                  key={dimension}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!editable || !canAlignSelection}
                  onClick={() => onEqualizeSelected(dimension)}
                  className="px-2 text-xs"
                >
                  {t(label)}
                </Button>
              ))}
            </div>
          </div>
          {!canAlignSelection ? (
            <p className="text-muted-foreground text-xs">
              {t('editor.layoutSameContainerHint')}
            </p>
          ) : null}
        </div>
      ) : selectedBlockNode ? (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="block-label">{t('editor.blockLabel')}</Label>
            <Input
              id="block-label"
              value={selectedBlockNode.data.title}
              onBlur={onEndEdit}
              onChange={(event) => {
                onBeginEdit(`node:${selectedBlockNode.id}:title`);
                onUpdateNode({ title: event.target.value });
              }}
              disabled={!editable}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="block-note">{t('editor.note')}</Label>
            <Input
              id="block-note"
              value={selectedBlockNode.data.description ?? ''}
              onBlur={onEndEdit}
              onChange={(event) => {
                onBeginEdit(`node:${selectedBlockNode.id}:description`);
                onUpdateNode({ description: event.target.value });
              }}
              disabled={!editable}
            />
          </div>
          {selectedPreset ? (
            <BlockFieldsForm
              fields={selectedPreset.fields}
              values={selectedBlockNode.data.fields ?? {}}
              editable={editable}
              onEditStart={(key) =>
                onBeginEdit(`node:${selectedBlockNode.id}:field:${key}`)
              }
              onEditEnd={onEndEdit}
              onChange={onUpdateNodeField}
            />
          ) : null}
        </div>
      ) : selectedTextNode ? (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="text-font-size">{t('editor.textFontSize')}</Label>
            <Input
              id="text-font-size"
              type="number"
              min={8}
              max={96}
              value={selectedTextNode.data.fontSize ?? DEFAULT_TEXT_FONT_SIZE}
              onBlur={onEndEdit}
              onChange={(event) => {
                onBeginEdit(`node:${selectedTextNode.id}:fontSize`);
                onUpdateTextNode({
                  fontSize: Number(event.target.value) || undefined,
                });
              }}
              disabled={!editable}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="text-align">{t('editor.textAlign')}</Label>
            <Select
              value={selectedTextNode.data.align ?? 'left'}
              onValueChange={(value) => {
                onBeginEdit(`node:${selectedTextNode.id}:align`);
                onUpdateTextNode({ align: value as TextAlign });
                onEndEdit();
              }}
              disabled={!editable}
            >
              <SelectTrigger id="text-align" className="w-full" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="left">
                  {t('editor.textAlignLeft')}
                </SelectItem>
                <SelectItem value="center">
                  {t('editor.textAlignCenter')}
                </SelectItem>
                <SelectItem value="right">
                  {t('editor.textAlignRight')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : selectedStickyNode ? (
        <div className="grid gap-2">
          <Label>{t('editor.stickyColor')}</Label>
          <div className="flex flex-wrap gap-2">
            {STICKY_COLOR_KEYS.map((color) => {
              const active =
                (selectedStickyNode.data.color ?? DEFAULT_STICKY_COLOR) ===
                color;

              return (
                <button
                  key={color}
                  type="button"
                  disabled={!editable}
                  onClick={() => {
                    onBeginEdit(`node:${selectedStickyNode.id}:color`);
                    onUpdateStickyNode({ color });
                    onEndEdit();
                  }}
                  aria-label={color}
                  aria-pressed={active}
                  className={cn(
                    'size-7 rounded-md border transition-transform',
                    STICKY_COLORS[color],
                    active
                      ? 'ring-primary scale-110 ring-2'
                      : 'hover:scale-105',
                  )}
                />
              );
            })}
          </div>
        </div>
      ) : selectedFrameNode ? (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="frame-title">{t('editor.frameTitle')}</Label>
            <Input
              id="frame-title"
              value={selectedFrameNode.data.title}
              onBlur={onEndEdit}
              onChange={(event) => {
                onBeginEdit(`node:${selectedFrameNode.id}:title`);
                onUpdateFrameNode({ title: event.target.value });
              }}
              disabled={!editable}
            />
          </div>
          <div className="grid gap-2">
            <Label>{t('editor.frameColor')}</Label>
            <div className="flex flex-wrap gap-2">
              {FRAME_COLOR_KEYS.map((color) => {
                const active =
                  (selectedFrameNode.data.color ?? DEFAULT_FRAME_COLOR) ===
                  color;
                return (
                  <button
                    key={color}
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      onBeginEdit(`node:${selectedFrameNode.id}:color`);
                      onUpdateFrameNode({ color });
                      onEndEdit();
                    }}
                    aria-label={color}
                    aria-pressed={active}
                    className={cn(
                      'size-7 rounded-md border transition-transform',
                      FRAME_COLORS[color],
                      active
                        ? 'ring-primary scale-110 ring-2'
                        : 'hover:scale-105',
                    )}
                  />
                );
              })}
            </div>
          </div>
          <div className="grid gap-2">
            <Label>{t('editor.frameLayout')}</Label>
            <Select
              value={selectedFrameNode.data.layout ?? 'free'}
              onValueChange={(value) => {
                const layout = value as FrameLayout;
                onBeginEdit(`node:${selectedFrameNode.id}:layout`);
                onUpdateFrameNode({
                  layout,
                  ...(layout !== 'free' &&
                  (selectedFrameNode.data.lanes?.length ?? 0) < MIN_FRAME_LANES
                    ? {
                        lanes: createDefaultFrameLanes([
                          t('editor.frameLaneDefault', { number: 1 }),
                          t('editor.frameLaneDefault', { number: 2 }),
                        ]),
                      }
                    : {}),
                });
                onEndEdit();
              }}
              disabled={!editable}
            >
              <SelectTrigger className="w-full" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="free">
                  {t('editor.frameLayoutFree')}
                </SelectItem>
                <SelectItem value="horizontal">
                  {t('editor.frameLayoutHorizontal')}
                </SelectItem>
                <SelectItem value="vertical">
                  {t('editor.frameLayoutVertical')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          {(selectedFrameNode.data.layout ?? 'free') !== 'free' ? (
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label>{t('editor.frameLanes')}</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  disabled={!editable}
                  aria-label={t('editor.frameAddLane')}
                  onClick={() => {
                    const lanes = selectedFrameNode.data.lanes ?? [];
                    onBeginEdit(`node:${selectedFrameNode.id}:lanes:add`);
                    onUpdateFrameNode({
                      lanes: addFrameLane(
                        lanes,
                        t('editor.frameLaneDefault', {
                          number: lanes.length + 1,
                        }),
                      ),
                    });
                    onEndEdit();
                  }}
                >
                  <Plus />
                </Button>
              </div>
              {(selectedFrameNode.data.lanes ?? []).map((lane, index) => (
                <div key={lane.id} className="flex items-center gap-1.5">
                  <Input
                    value={lane.title}
                    aria-label={t('editor.frameLaneName', {
                      number: index + 1,
                    })}
                    onBlur={onEndEdit}
                    onChange={(event) => {
                      onBeginEdit(
                        `node:${selectedFrameNode.id}:lane:${lane.id}:title`,
                      );
                      onUpdateFrameNode({
                        lanes: (selectedFrameNode.data.lanes ?? []).map(
                          (item) =>
                            item.id === lane.id
                              ? { ...item, title: event.target.value }
                              : item,
                        ),
                      });
                    }}
                    disabled={!editable}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    disabled={
                      !editable ||
                      (selectedFrameNode.data.lanes?.length ?? 0) <=
                        MIN_FRAME_LANES
                    }
                    aria-label={t('editor.frameRemoveLane')}
                    onClick={() => {
                      onBeginEdit(
                        `node:${selectedFrameNode.id}:lane:${lane.id}:remove`,
                      );
                      onUpdateFrameNode({
                        lanes: removeFrameLane(
                          selectedFrameNode.data.lanes ?? [],
                          lane.id,
                        ),
                      });
                      onEndEdit();
                    }}
                  >
                    <X />
                  </Button>
                </div>
              ))}
              <p className="text-muted-foreground text-xs">
                {t('editor.frameResizeLanesHint')}
              </p>
            </div>
          ) : null}
        </div>
      ) : selectedEdge ? (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="arrow-label">{t('editor.arrowLabel')}</Label>
            <Input
              id="arrow-label"
              value={(selectedEdge.data?.label ?? '').toString()}
              onBlur={onEndEdit}
              onChange={(event) => {
                onBeginEdit(`edge:${selectedEdge.id}:label`);
                onUpdateEdgeLabel(event.target.value);
              }}
              disabled={!editable}
            />
          </div>

          {/* Стиль линии: сплошная/пунктир и цвет из курируемой палитры. */}
          <div className="grid gap-2">
            <Label>{t('editor.lineStyle')}</Label>
            <Select
              value={selectedEdge.data?.lineStyle ?? 'solid'}
              onValueChange={(value) =>
                onPatchEdgeData({
                  lineStyle: value === 'dashed' ? 'dashed' : undefined,
                })
              }
              disabled={!editable}
            >
              <SelectTrigger className="w-full" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="solid">{t('editor.lineSolid')}</SelectItem>
                <SelectItem value="dashed">{t('editor.lineDashed')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>{t('editor.lineColor')}</Label>
            <div className="flex flex-wrap gap-2">
              {/* Первый свотч — дефолтный цвет линии из темы (токен отсутствует). */}
              {[undefined, ...EDGE_COLOR_KEYS].map((color) => {
                const active = selectedEdge.data?.color === color;

                return (
                  <button
                    key={color ?? 'default'}
                    type="button"
                    disabled={!editable}
                    onClick={() => onPatchEdgeData({ color })}
                    aria-label={color ?? 'default'}
                    aria-pressed={active}
                    className={cn(
                      'size-7 rounded-md border transition-transform',
                      !color && 'bg-muted-foreground/40',
                      active
                        ? 'ring-primary scale-110 ring-2'
                        : 'hover:scale-105',
                    )}
                    style={
                      color
                        ? {
                            backgroundColor: resolveEdgeColor(
                              color,
                              resolvedTheme,
                            ),
                          }
                        : undefined
                    }
                  />
                );
              })}
            </div>
          </div>

          {editable ? (
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={onSwapEdgeDirection}
            >
              <ArrowLeftRight />
              {t('editor.swapDirection')}
            </Button>
          ) : null}

          {/* Редко используемая геометрия и маркеры не конкурируют с базовыми действиями. */}
          <details className="group rounded-md border">
            <summary className="text-muted-foreground hover:text-foreground cursor-pointer px-3 py-2 text-xs font-medium">
              {t('editor.advancedConnection')}
            </summary>
            <div className="grid gap-4 border-t p-3">
              <div className="grid gap-2">
                <Label>{t('editor.attachment')}</Label>
                <Select
                  value={
                    selectedEdge.data?.sourceAuto &&
                    selectedEdge.data?.targetAuto
                      ? 'auto'
                      : 'fixed'
                  }
                  onValueChange={(value) =>
                    onSetEdgeAutoAttach(value === 'auto')
                  }
                  disabled={!editable}
                >
                  <SelectTrigger className="w-full" size="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">
                      {t('editor.attachmentAuto')}
                    </SelectItem>
                    <SelectItem value="fixed">
                      {t('editor.attachmentFixed')}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-2">
                  <Label>{t('editor.markerStart')}</Label>
                  <Select
                    value={markerToKind(selectedEdge.markerStart)}
                    onValueChange={(value) =>
                      onPatchEdge({
                        markerStart: kindToMarker(value as EdgeMarkerKind),
                      })
                    }
                    disabled={!editable}
                  >
                    <SelectTrigger className="w-full" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EDGE_MARKER_KINDS.map((kind) => (
                        <SelectItem key={kind} value={kind}>
                          {markerLabel(kind)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>{t('editor.markerEnd')}</Label>
                  <Select
                    value={markerToKind(selectedEdge.markerEnd)}
                    onValueChange={(value) =>
                      onPatchEdge({
                        markerEnd: kindToMarker(value as EdgeMarkerKind),
                      })
                    }
                    disabled={!editable}
                  >
                    <SelectTrigger className="w-full" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EDGE_MARKER_KINDS.map((kind) => (
                        <SelectItem key={kind} value={kind}>
                          {markerLabel(kind)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {editable ? (
                <p className="text-muted-foreground text-xs">
                  {t('editor.reconnectHint')}
                </p>
              ) : null}
            </div>
          </details>
        </div>
      ) : null}
    </aside>
  );
}
