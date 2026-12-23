// Подмодуль diagrams: Отвечает за цвет выбранного стикера.

import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Label } from '@/shared/ui/label';
import {
  DEFAULT_STICKY_COLOR,
  STICKY_COLORS,
  STICKY_COLOR_KEYS,
} from '@/directions/diagrams/canvas/config/stickyColors';
import type {
  CanvasFlowNode,
  CanvasStickyData,
} from '@/directions/diagrams/core/model/editor';

type StickySectionProps = {
  node: Extract<CanvasFlowNode, { type?: 'stickyNode' }>;
  editable: boolean;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
  onUpdate: (patch: Partial<CanvasStickyData>) => void;
};

export function StickySection({
  node,
  editable,
  onBeginEdit,
  onEndEdit,
  onUpdate,
}: StickySectionProps) {
  const { t } = useTranslation('diagrams');

  return (
    <div className="grid gap-2">
      <Label>{t('editor.stickyColor')}</Label>
      <div className="flex flex-wrap gap-2">
        {STICKY_COLOR_KEYS.map((color) => {
          const active = (node.data.color ?? DEFAULT_STICKY_COLOR) === color;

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
                STICKY_COLORS[color],
                active ? 'ring-primary scale-110 ring-2' : 'hover:scale-105',
              )}
            />
          );
        })}
      </div>
    </div>
  );
}
