// Подмодуль diagrams: Отображает resizable frame-контейнер; дочерние ноды перемещаются через parentId React Flow.

import { NodeResizer, type NodeProps } from '@xyflow/react';
import { cn } from '@/shared/lib/utils';
import type { CanvasFrameNode } from '@/directions/diagrams/core/model/editor';
import { useCanvasEditable } from '@/directions/diagrams/canvas/context/editableContext';
import {
  DEFAULT_FRAME_COLOR,
  FRAME_COLORS,
} from '@/directions/diagrams/canvas/config/frameColors';

const FRAME_MIN_WIDTH = 280;
const FRAME_MIN_HEIGHT = 180;

export function FrameNode({ data, selected }: NodeProps<CanvasFrameNode>) {
  const editable = useCanvasEditable();

  return (
    <div
      className={cn(
        'size-full rounded-xl border-2 border-dashed transition-colors',
        FRAME_COLORS[data.color ?? DEFAULT_FRAME_COLOR],
        selected && 'ring-primary ring-2 ring-offset-2 ring-offset-background',
      )}
    >
      <NodeResizer
        isVisible={editable && selected}
        minWidth={FRAME_MIN_WIDTH}
        minHeight={FRAME_MIN_HEIGHT}
        lineClassName="!border-primary"
        handleClassName="!size-2 !rounded-sm !border-background !bg-primary"
      />
      <div className="text-foreground/80 pointer-events-none px-3 py-2 text-xs font-semibold tracking-wide">
        {data.title}
      </div>
    </div>
  );
}
