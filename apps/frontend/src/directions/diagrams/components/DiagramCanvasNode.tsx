// Отвечает за отображение backend diagram node внутри canvas.

import { Box, Component, Database, Globe2, Server } from 'lucide-react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { CanvasFlowNode } from '../types/editor';

const iconByType: Record<string, typeof Box> = {
  service: Server,
  database: Database,
  external: Globe2,
  component: Component,
};

export function DiagramCanvasNode({ data }: NodeProps<CanvasFlowNode>) {
  const Icon = iconByType[data.type] ?? Box;

  return (
    <div className="bg-card text-card-foreground flex max-w-64 items-start gap-3 rounded-lg border px-3.5 py-2.5 shadow-sm">
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="!size-2 !border-background !bg-primary"
      />
      <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-md">
        <Icon className="size-[18px]" />
      </div>
      <div className="grid gap-0.5">
        <strong className="text-sm leading-tight font-medium">{data.title}</strong>
        {data.description ? (
          <span className="text-muted-foreground text-xs">{data.description}</span>
        ) : null}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="!size-2 !border-background !bg-primary"
      />
    </div>
  );
}
