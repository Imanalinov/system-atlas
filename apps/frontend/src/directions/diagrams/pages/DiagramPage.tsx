// Отвечает за страницу diagram canvas в новом workspace/project flow.

import { Background, Controls, MarkerType, MiniMap, ReactFlow, type Edge, type Viewport } from '@xyflow/react';
import { ChevronLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '@/modules/core/components/PageHeader';
import { editorApi } from '../api/editor';
import { DiagramCanvasNode } from '../components/DiagramCanvasNode';
import type { CanvasFlowNode, DiagramDetail } from '../types/editor';
import type { Project, Workspace } from '@/modules/core/types';

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card rounded-lg border px-3 py-2">
      <span className="text-muted-foreground text-xs">{label}</span>
      <strong className="block truncate text-sm font-medium">{value}</strong>
    </div>
  );
}

const nodeTypes = { diagramNode: DiagramCanvasNode };

const toFlowNodes = (diagram: DiagramDetail): CanvasFlowNode[] =>
  diagram.nodes.map((node) => ({
    id: node.id,
    type: 'diagramNode',
    position: { x: node.positionX, y: node.positionY },
    data: {
      type: node.type,
      title: node.title,
      description: node.description,
    },
    draggable: false,
  }));

const toFlowEdges = (diagram: DiagramDetail): Edge[] =>
  diagram.edges.map((edge) => ({
    id: edge.id,
    source: edge.sourceNodeId,
    target: edge.targetNodeId,
    label: edge.label ?? undefined,
    type: 'smoothstep',
    markerEnd: { type: MarkerType.ArrowClosed },
  }));

const toInitialViewport = (diagram: DiagramDetail): Viewport | undefined => {
  if (!diagram.layout) return undefined;
  return {
    x: diagram.layout.viewportX,
    y: diagram.layout.viewportY,
    zoom: diagram.layout.zoom,
  };
};

export function DiagramPage() {
  const { diagramId = '' } = useParams();
  const [diagram, setDiagram] = useState<DiagramDetail | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function load() {
      setIsLoading(true);
      setError('');
      try {
        const diagramData = await editorApi.getDiagram(diagramId);
        const projectData = await editorApi.getProject(diagramData.projectId);
        const workspaceData = await editorApi.getWorkspace(projectData.workspaceId);
        if (!mounted) return;
        setDiagram(diagramData);
        setProject(projectData);
        setWorkspace(workspaceData);
      } catch (caught) {
        if (mounted) setError(getFriendlyErrorMessage(caught));
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    if (diagramId) load();
    return () => {
      mounted = false;
    };
  }, [diagramId]);

  const nodes = useMemo(() => (diagram ? toFlowNodes(diagram) : []), [diagram]);
  const edges = useMemo(() => (diagram ? toFlowEdges(diagram) : []), [diagram]);
  const initialViewport = useMemo(() => (diagram ? toInitialViewport(diagram) : undefined), [diagram]);

  return (
    <main className="bg-background min-h-screen">
      <div className="mx-auto w-full max-w-5xl px-6 py-8 md:px-10">
        <PageHeader
        eyebrow="Diagram"
        title={diagram?.name ?? 'Diagram canvas'}
        description={diagram?.description ?? null}
        action={
          project ? (
            <Button asChild variant="outline" size="sm">
              <Link to={`/main/projects/${project.id}/diagrams`}>
                <ChevronLeft />
                Pages
              </Link>
            </Button>
          ) : null
        }
      />

      <StatusMessage message={error} tone="error" />

      {isLoading ? <p className="text-muted-foreground text-sm">Loading diagram...</p> : null}

      {diagram ? (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetaItem label="Workspace" value={workspace?.name ?? 'Unknown'} />
            <MetaItem label="Project" value={project?.name ?? 'Unknown'} />
            <MetaItem label="Access" value={workspace?.role ?? 'VIEWER'} />
            <MetaItem label="Canvas" value={`${nodes.length} nodes / ${edges.length} edges`} />
          </div>

          <section
            className="bg-muted/30 h-[68vh] min-h-[420px] overflow-hidden rounded-xl border"
            aria-label={`${diagram.name} canvas`}
          >
            {nodes.length ? (
              <ReactFlow
                key={diagram.id}
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                defaultViewport={initialViewport}
                fitView={!initialViewport}
                fitViewOptions={{ padding: 0.2 }}
                nodesDraggable={false}
                nodesConnectable={false}
                elementsSelectable={false}
                proOptions={{ hideAttribution: true }}
              >
                <Background className="!bg-transparent" gap={24} />
                <MiniMap pannable zoomable />
                <Controls showInteractive={false} />
              </ReactFlow>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
                <strong className="text-sm font-medium">{diagram.name}</strong>
                <span className="text-muted-foreground text-sm">
                  Backend вернул пустой canvas без nodes.
                </span>
              </div>
            )}
          </section>
        </div>
      ) : null}
      </div>
    </main>
  );
}
