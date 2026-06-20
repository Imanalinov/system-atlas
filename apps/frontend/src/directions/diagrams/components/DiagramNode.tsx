// Отвечает за отображение блока диаграммы внутри canvas (общий для редактора и read-only).

import type { NodeProps } from '@xyflow/react';
import { Handle, Position } from '@xyflow/react';
import { Boxes, Component, Database, Globe2, Server, User } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { CanvasFlowNode, DiagramNodeKind } from '../types/editor';

const iconByKind: Record<DiagramNodeKind, typeof Server> = {
  service: Server,
  database: Database,
  external: Globe2,
  component: Component,
  queue: Boxes,
  actor: User,
};

const accentByKind: Record<DiagramNodeKind, string> = {
  service: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  database: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
  external: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  component: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  queue: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  actor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
};

export function DiagramNode({ data, selected }: NodeProps<CanvasFlowNode>) {
  const Icon = iconByKind[data.type] ?? Server;

  return (
    <div
      className={cn(
        'bg-card text-card-foreground flex max-w-64 items-start gap-3 rounded-lg border px-3.5 py-2.5 shadow-sm transition-shadow',
        selected && 'ring-primary ring-2',
      )}
    >
      <Handle type="target" position={Position.Left} className="!size-2 !border-background !bg-primary" />
      <div
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-md',
          accentByKind[data.type] ?? accentByKind.service,
        )}
      >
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
