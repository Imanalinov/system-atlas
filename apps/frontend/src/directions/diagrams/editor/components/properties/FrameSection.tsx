// Подмодуль diagrams: Отвечает за название, цвет и раскладку выбранного фрейма.

import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { FRAME_COLORS } from '@/directions/diagrams/canvas/config/frameColors';
import {
  createDefaultFrameLanes,
  MIN_FRAME_LANES,
} from '@/directions/diagrams/canvas/config/frameLanes';
import {
  DEFAULT_FRAME_COLOR,
  FRAME_COLOR_KEYS,
} from '@/directions/diagrams/core/model/diagramMetadata';
import type {
  CanvasFlowNode,
  CanvasFrameData,
  FrameLayout,
} from '@/directions/diagrams/core/model/editor';
import { FrameLanesSection } from './FrameLanesSection';

type FrameSectionProps = {
  node: Extract<CanvasFlowNode, { type?: 'frameNode' }>;
  editable: boolean;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
  onUpdate: (patch: Partial<CanvasFrameData>) => void;
};

export function FrameSection({
  node,
  editable,
  onBeginEdit,
  onEndEdit,
  onUpdate,
}: FrameSectionProps) {
  const { t } = useTranslation('diagrams');

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="frame-title">{t('editor.frameTitle')}</Label>
        <Input
          id="frame-title"
          value={node.data.title}
          onBlur={onEndEdit}
          onChange={(event) => {
            onBeginEdit(`node:${node.id}:title`);
            onUpdate({ title: event.target.value });
          }}
          disabled={!editable}
        />
      </div>
      <div className="grid gap-2">
        <Label>{t('editor.frameColor')}</Label>
        <div className="flex flex-wrap gap-2">
          {FRAME_COLOR_KEYS.map((color) => {
            const active = (node.data.color ?? DEFAULT_FRAME_COLOR) === color;
            return (
              <button
                key={color}
                type="button"
                disabled={!editable}
                onClick={() => {
                  onBeginEdit(`node:${node.id}:color`);
                  onUpdate({ color });
                  onEndEdit();
                }}
                aria-label={color}
                aria-pressed={active}
                className={cn(
                  'size-7 rounded-md border transition-transform',
                  FRAME_COLORS[color],
                  active ? 'ring-primary scale-110 ring-2' : 'hover:scale-105',
                )}
              />
            );
          })}
        </div>
      </div>
      <div className="grid gap-2">
        <Label>{t('editor.frameLayout')}</Label>
        <Select
          value={node.data.layout ?? 'free'}
          onValueChange={(value) => {
            const layout = value as FrameLayout;
            onBeginEdit(`node:${node.id}:layout`);
            onUpdate({
              layout,
              ...(layout !== 'free' &&
              (node.data.lanes?.length ?? 0) < MIN_FRAME_LANES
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
            <SelectItem value="free">{t('editor.frameLayoutFree')}</SelectItem>
            <SelectItem value="horizontal">
              {t('editor.frameLayoutHorizontal')}
            </SelectItem>
            <SelectItem value="vertical">
              {t('editor.frameLayoutVertical')}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      {(node.data.layout ?? 'free') !== 'free' ? (
        <FrameLanesSection
          node={node}
          editable={editable}
          onBeginEdit={onBeginEdit}
          onEndEdit={onEndEdit}
          onUpdate={onUpdate}
        />
      ) : null}
    </div>
  );
}
