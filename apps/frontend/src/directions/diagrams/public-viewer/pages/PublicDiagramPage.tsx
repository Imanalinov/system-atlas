// Подмодуль diagrams: Отвечает за публичный view-only рендер опубликованной диаграммы без workspace-данных и editor controls.
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ConnectionMode } from '@xyflow/react';
import { FileQuestion, Hexagon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';
import { AtlasCanvas } from '@/shared/canvas/AtlasCanvas';
import { getPublicDiagram } from '../api/publicDiagram';
import { DiagramNode } from '@/directions/diagrams/canvas/components/nodes/DiagramNode';
import { FrameNode } from '@/directions/diagrams/canvas/components/nodes/FrameNode';
import { LabeledEdge } from '@/directions/diagrams/canvas/components/edges/LabeledEdge';
import { ShapeNode } from '@/directions/diagrams/canvas/components/nodes/ShapeNode';
import { StickyNode } from '@/directions/diagrams/canvas/components/nodes/StickyNode';
import { TextNode } from '@/directions/diagrams/canvas/components/nodes/TextNode';
import { withEdgeMarkerColors } from '@/directions/diagrams/canvas/config/edgeColors';
import {
  DIAGRAM_CANVAS_LAYER_STYLE,
  EDGE_Z_INDEX,
  withEdgeLayers,
  withElementLayers,
} from '@/directions/diagrams/canvas/config/elementLayers';
import type { CanvasActions } from '@/directions/diagrams/canvas/context/canvasActionsContext';
import { CanvasRuntimeProvider } from '@/directions/diagrams/canvas/context/CanvasRuntimeProvider';
import { PresetsProvider } from '@/directions/diagrams/canvas/context/presetsContext';
import { useTheme } from '@/shared/ui/theme-provider';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';

const nodeTypes = {
  diagramNode: DiagramNode,
  textNode: TextNode,
  stickyNode: StickyNode,
  shapeNode: ShapeNode,
  frameNode: FrameNode,
};
const edgeTypes = { labeled: LabeledEdge };
const readOnlyCanvasActions: CanvasActions = {
  takeSnapshot: () => undefined,
  updateNodes: () => undefined,
  updateEdges: () => undefined,
};

export function PublicDiagramPage() {
  const { t } = useTranslation('diagrams');
  const { publicId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const preview = searchParams.get('preview') === '1';
  const { resolvedTheme } = useTheme();
  const query = useQuery({
    queryKey: ['public-diagram', publicId, preview],
    queryFn: () => getPublicDiagram(publicId, preview),
    enabled: Boolean(publicId),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  });
  const diagram = query.data ?? null;
  const edges = useMemo<CanvasFlowEdge[]>(
    () =>
      withEdgeLayers(
        (diagram?.edges ?? []).map((edge) =>
          withEdgeMarkerColors(
            { ...edge, data: { ...edge.data, editable: false } },
            resolvedTheme,
          ),
        ),
        diagram?.nodes ?? [],
      ),
    [diagram?.edges, diagram?.nodes, resolvedTheme],
  );
  const nodes = useMemo(
    () => withElementLayers(diagram?.nodes ?? []),
    [diagram?.nodes],
  );

  if (query.isPending) {
    return (
      <main className="bg-background text-muted-foreground grid h-dvh place-items-center px-6 text-center text-sm">
        {t('publicView.loading')}
      </main>
    );
  }

  if (query.isError || !diagram) {
    return (
      <main className="bg-background relative grid h-dvh place-items-center px-6 text-center">
        <section className="grid max-w-sm justify-items-center gap-3">
          <span className="bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-xl">
            <FileQuestion className="size-5" />
          </span>
          <div className="grid gap-1">
            <h1 className="text-lg font-semibold">
              {t('publicView.unavailableTitle')}
            </h1>
            <p className="text-muted-foreground text-sm">
              {t('publicView.unavailableDescription')}
            </p>
          </div>
        </section>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="bg-background/90 text-foreground absolute right-2 bottom-2 flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] font-medium shadow-sm sm:right-3 sm:bottom-3"
        >
          <Hexagon className="size-3.5" />
          System Atlas
        </a>
      </main>
    );
  }

  return (
    <CanvasRuntimeProvider actions={readOnlyCanvasActions} editable={false}>
      <PresetsProvider value={new Map()}>
        <main className="bg-background flex h-dvh min-h-0 flex-col">
          {diagram.publicShowTitle ? (
            <header className="flex shrink-0 items-center gap-3 border-b px-3 py-2.5 sm:px-4 sm:py-3">
              <h1 className="truncate text-sm font-semibold">
                {diagram.title}
              </h1>
            </header>
          ) : null}
          <AtlasCanvas
            style={DIAGRAM_CANVAS_LAYER_STYLE}
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            connectionMode={ConnectionMode.Loose}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            selectionOnDrag={false}
            panOnScroll={diagram.publicAllowPanZoom}
            panOnDrag={diagram.publicAllowPanZoom ? [1, 2] : false}
            panActivationKeyCode={
              diagram.publicAllowPanZoom ? 'Space' : null
            }
            zoomOnPinch={diagram.publicAllowPanZoom}
            zoomOnScroll={false}
            zoomOnDoubleClick={false}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            defaultEdgeOptions={{ zIndex: EDGE_Z_INDEX }}
            // Справа внизу стоит плашка System Atlas: подпись React Flow не должна под ней прятаться.
            attributionPosition="bottom-left"
          />
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="bg-background/90 text-foreground absolute right-2 bottom-2 flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] font-medium shadow-sm sm:right-3 sm:bottom-3 sm:px-2.5 sm:text-xs"
          >
            <Hexagon className="size-3.5" />
            System Atlas
          </a>
        </main>
      </PresetsProvider>
    </CanvasRuntimeProvider>
  );
}
