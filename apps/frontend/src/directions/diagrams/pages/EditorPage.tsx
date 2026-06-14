import {
  addEdge,
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import { Eye, Link2, Plus, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getDiagram, saveDiagram } from '../api/diagrams';
import { createPaymentTemplate } from '../data/paymentTemplate';
import { PaymentNodeComponent } from '../components/PaymentNode';
import { ShareModal } from '../components/ShareModal';
import type { Diagram, PaymentEdge, PaymentNode, PaymentNodeData, PaymentNodeKind } from '../types/payment';

const nodeTypes = { paymentNode: PaymentNodeComponent };

const blockKinds: Array<{ kind: PaymentNodeKind; label: string }> = [
  { kind: 'actor', label: 'Customer' },
  { kind: 'merchant', label: 'Checkout Page' },
  { kind: 'backend', label: 'Merchant Backend' },
  { kind: 'payment', label: 'Payment API' },
  { kind: 'bank', label: 'Bank / Network' },
  { kind: 'optional', label: 'Optional 3DS' },
  { kind: 'webhook', label: 'Webhook Endpoint' },
  { kind: 'database', label: 'Order System' },
];

export function EditorPage() {
  const { diagramId } = useParams();
  const navigate = useNavigate();
  const [diagramMeta, setDiagramMeta] = useState<Pick<Diagram, 'id' | 'publicId' | 'createdAt' | 'updatedAt'>>({});
  const [title, setTitle] = useState('One-stage card payment');
  const [nodes, setNodes, onNodesChange] = useNodesState<PaymentNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<PaymentEdge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [status, setStatus] = useState('Ready');
  const [isShareOpen, setIsShareOpen] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function load() {
      setStatus('Loading...');
      try {
        const diagram = diagramId ? await getDiagram(diagramId) : createPaymentTemplate();
        if (!mounted) return;
        setDiagramMeta({
          id: diagram.id,
          publicId: diagram.publicId,
          createdAt: diagram.createdAt,
          updatedAt: diagram.updatedAt,
        });
        setTitle(diagram.title);
        setNodes(diagram.nodes);
        setEdges(diagram.edges);
        setStatus('Ready');
      } catch {
        const fallback = createPaymentTemplate();
        setTitle(fallback.title);
        setNodes(fallback.nodes);
        setEdges(fallback.edges);
        setStatus('Draft template loaded');
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, [diagramId, setEdges, setNodes]);

  const selectedNode = useMemo(
    () => nodes.find((node) => node.id === selectedNodeId) as PaymentNode | undefined,
    [nodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () => edges.find((edge) => edge.id === selectedEdgeId) as PaymentEdge | undefined,
    [edges, selectedEdgeId],
  );

  const diagram: Diagram = useMemo(
    () => ({
      ...diagramMeta,
      title,
      nodes: nodes as PaymentNode[],
      edges: edges as PaymentEdge[],
    }),
    [diagramMeta, edges, nodes, title],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((current) =>
        addEdge(
          {
            ...connection,
            id: `e-${connection.source}-${connection.target}-${Date.now()}`,
            type: 'smoothstep',
            label: 'Next',
            data: { label: 'Next' },
            markerEnd: { type: MarkerType.ArrowClosed },
          },
          current,
        ),
      );
    },
    [setEdges],
  );

  const onSelectionChange = useCallback(({ nodes, edges }: OnSelectionChangeParams) => {
    setSelectedNodeId(nodes[0]?.id ?? null);
    setSelectedEdgeId(edges[0]?.id ?? null);
  }, []);

  const addBlock = (kind: PaymentNodeKind, label: string) => {
    const newNode: PaymentNode = {
      id: `${kind}-${Date.now()}`,
      type: 'paymentNode',
      position: { x: 120 + nodes.length * 24, y: 80 + nodes.length * 18 },
      data: { kind, label },
    };
    setNodes((current) => [...current, newNode]);
  };

  const updateSelectedNode = (patch: Partial<PaymentNodeData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId ? { ...node, data: { ...node.data, ...patch } } : node,
      ),
    );
  };

  const updateSelectedEdgeLabel = (label: string) => {
    if (!selectedEdgeId) return;
    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdgeId ? { ...edge, label, data: { ...edge.data, label } } : edge,
      ),
    );
  };

  const deleteSelected = () => {
    if (selectedNodeId) {
      setNodes((current) => current.filter((node) => node.id !== selectedNodeId));
      setEdges((current) =>
        current.filter((edge) => edge.source !== selectedNodeId && edge.target !== selectedNodeId),
      );
      setSelectedNodeId(null);
      return;
    }

    if (selectedEdgeId) {
      setEdges((current) => current.filter((edge) => edge.id !== selectedEdgeId));
      setSelectedEdgeId(null);
    }
  };

  const save = async () => {
    setStatus('Saving...');
    const saved = await saveDiagram(diagram);
    setDiagramMeta({
      id: saved.id,
      publicId: saved.publicId,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    });
    setTitle(saved.title);
    setNodes(saved.nodes);
    setEdges(saved.edges);
    setStatus('Saved');

    if (!diagramId && saved.id) {
      navigate(`/editor/${saved.id}`, { replace: true });
    }
  };

  const share = async () => {
    const saved = diagram.id ? diagram : await saveDiagram(diagram);
    setDiagramMeta({
      id: saved.id,
      publicId: saved.publicId,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    });
    setIsShareOpen(true);
  };

  return (
    <main className="editor-page">
      <header className="editor-topbar">
        <Link className="brand-link" to="/">
          System Atlas
        </Link>
        <input
          className="title-input"
          aria-label="Diagram title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <div className="topbar-actions">
          <span className="save-status">{status}</span>
          {diagram.publicId ? (
            <Link className="icon-text-button" to={`/d/${diagram.publicId}`} target="_blank">
              <Eye size={17} />
              View
            </Link>
          ) : null}
          <button className="icon-text-button" type="button" onClick={save}>
            <Save size={17} />
            Save
          </button>
          <button className="primary-button primary-button--small" type="button" onClick={share}>
            <Link2 size={17} />
            Share
          </button>
        </div>
      </header>

      <div className="editor-layout">
        <aside className="left-panel">
          <p className="panel-title">Blocks</p>
          <div className="block-list">
            {blockKinds.map((block) => (
              <button key={block.kind} type="button" onClick={() => addBlock(block.kind, block.label)}>
                <Plus size={16} />
                {block.label}
              </button>
            ))}
          </div>
        </aside>

        <section className="canvas-shell">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onSelectionChange={onSelectionChange}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            defaultEdgeOptions={{
              type: 'smoothstep',
              markerEnd: { type: MarkerType.ArrowClosed },
            }}
          >
            <Background color="#d8dee7" gap={24} />
            <MiniMap pannable zoomable />
            <Controls />
          </ReactFlow>
        </section>

        <aside className="right-panel">
          <div className="panel-header">
            <p className="panel-title">Properties</p>
            {(selectedNode || selectedEdge) && (
              <button className="icon-button icon-button--danger" type="button" onClick={deleteSelected} aria-label="Delete selected">
                <Trash2 size={17} />
              </button>
            )}
          </div>

          {selectedNode ? (
            <div className="properties">
              <label className="field">
                <span>Block label</span>
                <input
                  value={selectedNode.data.label}
                  onChange={(event) => updateSelectedNode({ label: event.target.value })}
                />
              </label>
              <label className="field">
                <span>Note</span>
                <input
                  value={selectedNode.data.note ?? ''}
                  onChange={(event) => updateSelectedNode({ note: event.target.value })}
                />
              </label>
            </div>
          ) : selectedEdge ? (
            <div className="properties">
              <label className="field">
                <span>Arrow label</span>
                <input
                  value={(selectedEdge.data?.label ?? selectedEdge.label ?? '').toString()}
                  onChange={(event) => updateSelectedEdgeLabel(event.target.value)}
                />
              </label>
            </div>
          ) : (
            <div className="empty-state">
              <p>Select a block or arrow.</p>
            </div>
          )}
        </aside>
      </div>

      {isShareOpen ? <ShareModal diagram={diagram} onClose={() => setIsShareOpen(false)} /> : null}
    </main>
  );
}
