// Подмодуль diagrams: Отвечает за отображение блока диаграммы внутри canvas (общий для редактора и read-only).

import type { NodeProps } from '@xyflow/react';
import { Handle, NodeResizer, useConnection } from '@xyflow/react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import type { CanvasBlockNode } from '@/directions/diagrams/core/model/editor';
import { resolveBlockAccent } from '@/directions/diagrams/block-presets/config/accents';
import { resolveBlockIcon } from '@/directions/diagrams/block-presets/config/icons';
import { usePreset } from '@/directions/diagrams/canvas/context/presetsContext';
import { useCanvasEditable } from '@/directions/diagrams/canvas/context/editableContext';
import {
  EDGE_SIDES,
  sideToPosition,
} from '@/directions/diagrams/core/model/edgeMarkers';
import {
  BLOCK_MIN_HEIGHT,
  BLOCK_MIN_WIDTH,
} from '@/directions/diagrams/canvas/config/nodeGeometry';

export function DiagramNode({
  id,
  data,
  selected,
}: NodeProps<CanvasBlockNode>) {
  const { t } = useTranslation('diagrams');
  // Иконка и акцент берутся из пресета (live по presetId), с фолбэком на дефолт.
  const preset = usePreset(data.presetId);
  const Icon = resolveBlockIcon(preset?.icon ?? data.presetIcon);
  const accent = resolveBlockAccent(preset?.accent ?? data.presetAccent);
  const editable = useCanvasEditable() && !data.locked;
  // Активная протяжка связи: хэндлы видны на всех блоках как цели для дропа.
  const connection = useConnection();
  const connecting = connection.inProgress;
  const isConnectionTarget = connecting && connection.fromNode?.id !== id;

  return (
    <div
      className={cn(
        'group bg-card text-card-foreground hover:border-primary/50 flex h-full min-h-full w-full min-w-[160px] items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors',
        selected && 'border-primary ring-primary ring-2',
        isConnectionTarget &&
          'border-primary bg-primary/5 ring-primary/25 ring-4',
      )}
    >
      {/* Ресайз ноды доступен только при редактировании и когда нода выбрана. */}
      <NodeResizer
        isVisible={editable && selected}
        minWidth={BLOCK_MIN_WIDTH}
        minHeight={BLOCK_MIN_HEIGHT}
        lineClassName="!border-primary"
        handleClassName="!size-2 !rounded-sm !border-background !bg-primary"
      />

      {/* Понятный «+» на каждой стороне: drag создаёт связь, а целевой блок принимает
          drop всей своей площадью. Хэндлы скрыты до hover/выбора/активной протяжки. */}
      {EDGE_SIDES.map((side) => (
        <Handle
          key={side}
          id={side}
          type="source"
          position={sideToPosition(side)}
          aria-label={t('editor.createConnection')}
          title={t('editor.createConnection')}
          className={cn(
            '!border-primary !bg-background !text-primary !flex !size-4 !items-center !justify-center !rounded-full !border !shadow-sm',
            'opacity-0 transition-opacity',
            editable && 'group-hover:opacity-100',
            editable && (selected || connecting) && 'opacity-100',
            !editable && '!pointer-events-none',
          )}
        >
          <Plus className="size-2.5" strokeWidth={2.5} />
        </Handle>
      ))}
      <div
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-md',
          accent,
        )}
      >
        <Icon size={17} strokeWidth={2} />
      </div>
      <div className="grid gap-0.5">
        <div className="text-sm leading-tight font-medium">{data.title}</div>
        {data.description ? (
          <div className="text-muted-foreground text-xs">
            {data.description}
          </div>
        ) : null}
      </div>
    </div>
  );
}
