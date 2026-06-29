// Отвечает за отображение блока диаграммы внутри canvas (общий для редактора и read-only).

import type { NodeProps } from '@xyflow/react';
import { Handle, NodeResizer } from '@xyflow/react';
import { cn } from '@/shared/lib/utils';
import type { CanvasBlockNode } from '../types/editor';
import { resolveBlockAccent } from '../presets/accents';
import { resolveBlockIcon } from '../presets/icons';
import { usePreset } from '../presets/presetsContext';
import { useCanvasEditable } from '../presets/editableContext';
import { EDGE_SIDES, sideToPosition } from '../utils/edgeMarkers';

const MIN_NODE_WIDTH = 160;
const MIN_NODE_HEIGHT = 52;

export function DiagramNode({ data, selected }: NodeProps<CanvasBlockNode>) {
  // Иконка и акцент берутся из пресета (live по presetId), с фолбэком на дефолт.
  const preset = usePreset(data.presetId);
  const Icon = resolveBlockIcon(preset?.icon);
  const accent = resolveBlockAccent(preset?.accent);
  const editable = useCanvasEditable();

  return (
    <div
      className={cn(
        'bg-card text-card-foreground hover:border-primary/50 flex h-full min-h-full w-full min-w-[160px] items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors',
        selected && 'border-primary ring-primary ring-2',
      )}
    >
      {/* Ресайз ноды доступен только при редактировании и когда нода выбрана. */}
      <NodeResizer
        isVisible={editable && selected}
        minWidth={MIN_NODE_WIDTH}
        minHeight={MIN_NODE_HEIGHT}
        lineClassName="!border-primary"
        handleClassName="!size-2 !rounded-sm !border-background !bg-primary"
      />

      {/* Хэндл на каждой стороне: id = сторона; connectionMode=loose делает каждый и source, и target. */}
      {EDGE_SIDES.map((side) => (
        <Handle
          key={side}
          id={side}
          type="source"
          position={sideToPosition(side)}
          className="!size-2 !border-background !bg-primary"
        />
      ))}
      <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', accent)}>
        <Icon size={17} strokeWidth={2} />
      </div>
      <div className="grid gap-0.5">
        <div className="text-sm leading-tight font-medium">{data.title}</div>
        {data.description ? (
          <div className="text-muted-foreground text-xs">{data.description}</div>
        ) : null}
      </div>
    </div>
  );
}
