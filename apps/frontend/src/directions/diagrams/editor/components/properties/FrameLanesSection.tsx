// Подмодуль diagrams: Отвечает за дорожки фрейма: добавление, имя и удаление.

import { Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  addFrameLane,
  MIN_FRAME_LANES,
  removeFrameLane,
} from '@/directions/diagrams/canvas/config/frameLanes';
import type {
  CanvasFlowNode,
  CanvasFrameData,
} from '@/directions/diagrams/core/model/editor';

type FrameLanesSectionProps = {
  node: Extract<CanvasFlowNode, { type?: 'frameNode' }>;
  editable: boolean;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
  onUpdate: (patch: Partial<CanvasFrameData>) => void;
};

export function FrameLanesSection({
  node,
  editable,
  onBeginEdit,
  onEndEdit,
  onUpdate,
}: FrameLanesSectionProps) {
  const { t } = useTranslation('diagrams');

  return (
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
            const lanes = node.data.lanes ?? [];
            onBeginEdit(`node:${node.id}:lanes:add`);
            onUpdate({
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
      {(node.data.lanes ?? []).map((lane, index) => (
        <div key={lane.id} className="flex items-center gap-1.5">
          <Input
            value={lane.title}
            aria-label={t('editor.frameLaneName', {
              number: index + 1,
            })}
            onBlur={onEndEdit}
            onChange={(event) => {
              onBeginEdit(`node:${node.id}:lane:${lane.id}:title`);
              onUpdate({
                lanes: (node.data.lanes ?? []).map((item) =>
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
              !editable || (node.data.lanes?.length ?? 0) <= MIN_FRAME_LANES
            }
            aria-label={t('editor.frameRemoveLane')}
            onClick={() => {
              onBeginEdit(`node:${node.id}:lane:${lane.id}:remove`);
              onUpdate({
                lanes: removeFrameLane(node.data.lanes ?? [], lane.id),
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
  );
}
