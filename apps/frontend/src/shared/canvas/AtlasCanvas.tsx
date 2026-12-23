// Отвечает за общий canvas-компонент System Atlas без бизнес-логики направлений.

import {
  Background,
  ReactFlow,
  SelectionMode,
  type Edge,
  type Node,
  type ReactFlowProps,
} from '@xyflow/react';
import { useMemo } from 'react';
import { cn } from '@/shared/lib/utils';
import { useTheme } from '@/shared/ui/theme-provider';
import { getViewportExtent } from './viewportExtent';

type AtlasCanvasProps<TNode extends Node = Node, TEdge extends Edge = Edge> = ReactFlowProps<
  TNode,
  TEdge
> & {
  backgroundGap?: number;
  wrapperClassName?: string;
};

// Figma-подобная навигация: двумя пальцами по тачпаду — панорамирование,
// pinch и Cmd/Ctrl+scroll — зум, пробел/средняя/правая кнопка — pan,
// drag по пустому месту — рамка выделения.
// Чувствительность: панорамирование чуть отзывчивее дефолта, зум к курсору
// и расширенный диапазон зума ближе к FigJam (см. backlog #15).
const figmaNavigationDefaults = {
  panOnScroll: true,
  panOnScrollSpeed: 0.8,
  zoomOnScroll: false,
  zoomOnPinch: true,
  zoomOnDoubleClick: false,
  panOnDrag: [1, 2],
  panActivationKeyCode: 'Space',
  selectionOnDrag: true,
  selectionMode: SelectionMode.Partial,
  minZoom: 0.2,
  maxZoom: 3,
  // Удаление — действие направления: встроенное не знает о правах, блокировках и истории.
  deleteKeyCode: null,
} satisfies Partial<ReactFlowProps>;

export function AtlasCanvas<TNode extends Node = Node, TEdge extends Edge = Edge>({
  backgroundGap = 24,
  children,
  className,
  nodes = [],
  translateExtent,
  wrapperClassName,
  ...props
}: AtlasCanvasProps<TNode, TEdge>) {
  // colorMode синхронизирует Background React Flow с темой приложения.
  const { resolvedTheme } = useTheme();
  const viewportExtent = useMemo(
    () => translateExtent ?? getViewportExtent(nodes),
    [nodes, translateExtent],
  );

  return (
    <section className={cn('bg-muted/30 min-w-0 flex-1', wrapperClassName)}>
      <ReactFlow<TNode, TEdge>
        className={cn('atlas-canvas', className)}
        colorMode={resolvedTheme}
        {...figmaNavigationDefaults}
        nodes={nodes}
        translateExtent={viewportExtent}
        {...props}
      >
        <Background className="!bg-transparent" gap={backgroundGap} />
        {children}
      </ReactFlow>
    </section>
  );
}
