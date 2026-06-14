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
    <div className="diagram-node">
      <Handle className="diagram-node__handle" type="target" position={Position.Left} isConnectable={false} />
      <div className="diagram-node__icon">
        <Icon size={18} />
      </div>
      <div className="diagram-node__copy">
        <strong>{data.title}</strong>
        {data.description ? <span>{data.description}</span> : null}
      </div>
      <Handle className="diagram-node__handle" type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}
