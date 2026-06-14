// Отвечает за страницу diagram canvas в новом workspace/project flow.

import { Background, Controls, MarkerType, MiniMap, ReactFlow, type Edge, type Viewport } from '@xyflow/react';
import { ChevronLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../../shared/api/errors';
import { StatusMessage } from '../../../shared/ui/StatusMessage';
import { MainLayout } from '../../../modules/core/MainLayout';
import { editorApi } from '../api/editor';
import { DiagramCanvasNode } from '../components/DiagramCanvasNode';
import type { CanvasFlowNode, DiagramDetail } from '../types/editor';
import type { Project, Workspace } from '../../../modules/core/types';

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
    <MainLayout>
      <section className="diagram-page">
        <header className="content-header">
          <div>
            <p className="eyebrow">Diagram</p>
            <h1>{diagram?.name ?? 'Diagram canvas'}</h1>
            {diagram?.description ? <p className="muted">{diagram.description}</p> : null}
          </div>
          {project ? (
            <Link className="icon-text-button" to={`/projects/${project.id}/diagrams`}>
              <ChevronLeft size={16} />
              Pages
            </Link>
          ) : null}
        </header>

        <StatusMessage message={error} tone="error" />

        {isLoading ? <p className="muted">Loading diagram...</p> : null}

        {diagram ? (
          <section className="diagram-workspace">
            <div className="diagram-meta">
              <div>
                <span>Workspace</span>
                <strong>{workspace?.name ?? 'Unknown'}</strong>
              </div>
              <div>
                <span>Project</span>
                <strong>{project?.name ?? 'Unknown'}</strong>
              </div>
              <div>
                <span>Access</span>
                <strong>{workspace?.role ?? 'VIEWER'}</strong>
              </div>
              <div>
                <span>Canvas</span>
                <strong>{nodes.length} nodes / {edges.length} edges</strong>
              </div>
            </div>

            <section className="diagram-canvas" aria-label={`${diagram.name} canvas`}>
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
                  <Background color="#d8dee7" gap={24} />
                  <MiniMap pannable zoomable />
                  <Controls showInteractive={false} />
                </ReactFlow>
              ) : (
                <div className="empty-canvas">
                  <strong>{diagram.name}</strong>
                  <span>Backend вернул пустой canvas без nodes.</span>
                </div>
              )}
            </section>
          </section>
        ) : null}
      </section>
    </MainLayout>
  );
}
