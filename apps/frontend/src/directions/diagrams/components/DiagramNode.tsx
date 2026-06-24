// Отвечает за отображение блока диаграммы внутри canvas (общий для редактора и read-only).

import type { NodeProps } from '@xyflow/react';
import { Handle, Position } from '@xyflow/react';
import { cn } from '@/shared/lib/utils';
import type { CanvasFlowNode } from '../types/editor';
import { resolveBlockAccent } from '../presets/accents';
import { resolveBlockIcon } from '../presets/icons';
import { usePreset } from '../presets/presetsContext';

export function DiagramNode({ data, selected }: NodeProps<CanvasFlowNode>) {
  // Иконка и акцент берутся из пресета (live по presetId), с фолбэком на дефолт.
  const preset = usePreset(data.presetId);
  const Icon = resolveBlockIcon(preset?.icon);
  const accent = resolveBlockAccent(preset?.accent);

  return (
    <div
      className={cn(
        'bg-card text-card-foreground hover:border-primary/50 flex max-w-64 items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors',
        selected && 'border-primary ring-primary ring-2',
      )}
    >
      <Handle type="target" position={Position.Left} className="!size-2 !border-background !bg-primary" />
      <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', accent)}>
        <Icon size={17} strokeWidth={2} />
      </div>
      <div className="grid gap-0.5">
        <div className="text-sm leading-tight font-medium">{data.title}</div>
        {data.description ? (
          <div className="text-muted-foreground text-xs">{data.description}</div>
        ) : null}
      </div>
      <Handle type="source" position={Position.Right} className="!size-2 !border-background !bg-primary" />
    </div>
  );
}
