// Отвечает за общий canvas-компонент System Atlas без бизнес-логики направлений.

import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
  type ReactFlowProps,
} from '@xyflow/react';
import { cn } from '@/shared/lib/utils';

type AtlasCanvasProps<TNode extends Node = Node, TEdge extends Edge = Edge> = ReactFlowProps<
  TNode,
  TEdge
> & {
  backgroundGap?: number;
  showControls?: boolean;
  showMiniMap?: boolean;
  wrapperClassName?: string;
};

export function AtlasCanvas<TNode extends Node = Node, TEdge extends Edge = Edge>({
  backgroundGap = 24,
  children,
  className,
  showControls = true,
  showMiniMap = true,
  wrapperClassName,
  ...props
}: AtlasCanvasProps<TNode, TEdge>) {
  return (
    <section className={cn('bg-muted/30 min-w-0 flex-1', wrapperClassName)}>
      <ReactFlow<TNode, TEdge> className={className} {...props}>
        <Background className="!bg-transparent" gap={backgroundGap} />
        {showMiniMap ? <MiniMap pannable zoomable /> : null}
        {showControls ? <Controls /> : null}
        {children}
      </ReactFlow>
    </section>
  );
}
