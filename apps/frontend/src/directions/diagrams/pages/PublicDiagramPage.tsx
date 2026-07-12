// Отвечает за публичный view-only рендер опубликованной диаграммы без workspace-данных и editor controls.
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileQuestion, Hexagon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { AtlasCanvas } from '@/shared/canvas/AtlasCanvas';
import { getPublishedDiagram, fromPublicDetail } from '../api/diagrams';
import { DiagramNode } from '../components/DiagramNode';
import { LabeledEdge } from '../components/LabeledEdge';
import { ShapeNode } from '../components/ShapeNode';
import { StickyNode } from '../components/StickyNode';
import { TextNode } from '../components/TextNode';
import { withEdgeMarkerColors } from '../presets/edgeColors';
import { EditableProvider } from '../presets/editableContext';
import { PresetsProvider } from '../presets/presetsContext';
import { useTheme } from '@/shared/ui/theme-provider';

const nodeTypes = {
  diagramNode: DiagramNode,
  textNode: TextNode,
  stickyNode: StickyNode,
  shapeNode: ShapeNode,
};
const edgeTypes = { labeled: LabeledEdge };

export function PublicDiagramPage() {
  const { t } = useTranslation('diagrams');
  const { publicId = '' } = useParams();
  const { resolvedTheme } = useTheme();
  const query = useQuery({
    queryKey: ['public-diagram', publicId],
    queryFn: () => getPublishedDiagram(publicId),
    enabled: Boolean(publicId),
    retry: false,
  });
  const diagram = useMemo(() => (query.data ? fromPublicDetail(query.data) : null), [query.data]);
  const edges = useMemo(
    () =>
      (diagram?.edges ?? []).map((edge) =>
        withEdgeMarkerColors({ ...edge, data: { ...edge.data, editable: false } }, resolvedTheme),
      ),
    [diagram?.edges, resolvedTheme],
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
            <h1 className="text-lg font-semibold">{t('publicView.unavailableTitle')}</h1>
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
    <EditableProvider value={false}>
      <PresetsProvider value={new Map()}>
        <main className="bg-background flex h-dvh min-h-0 flex-col">
          <header className="flex shrink-0 items-center gap-3 border-b px-3 py-2.5 sm:px-4 sm:py-3">
            <h1 className="truncate text-sm font-semibold">{diagram.title}</h1>
          </header>
          <AtlasCanvas
            nodes={diagram.nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            selectionOnDrag={false}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            showMiniMap={false}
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
    </EditableProvider>
  );
}
