// Отвечает за редактор payment-схемы: canvas, блоки и свойства.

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
import { Eye, Hexagon, Link2, Plus, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { ThemeToggle } from '@/shared/ui/theme-toggle';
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
    <main className="bg-background flex h-screen flex-col">
      <header className="flex items-center gap-3 border-b px-4 py-2.5">
        <Link to="/" className="flex items-center gap-2">
          <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md">
            <Hexagon className="size-4" />
          </span>
          <span className="hidden text-sm font-semibold tracking-tight sm:inline">System Atlas</span>
        </Link>

        <Input
          aria-label="Diagram title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="max-w-xs"
        />

        <div className="ml-auto flex items-center gap-2">
          <span className="text-muted-foreground mr-1 text-xs">{status}</span>
          {diagram.publicId ? (
            <Button asChild variant="ghost" size="sm">
              <Link to={`/d/${diagram.publicId}`} target="_blank">
                <Eye />
                View
              </Link>
            </Button>
          ) : null}
          <Button variant="outline" size="sm" type="button" onClick={save}>
            <Save />
            Save
          </Button>
          <Button size="sm" type="button" onClick={share}>
            <Link2 />
            Share
          </Button>
          <ThemeToggle />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="bg-sidebar w-56 shrink-0 overflow-auto border-r p-3">
          <p className="text-muted-foreground mb-2 px-1 text-xs font-medium tracking-wide uppercase">
            Blocks
          </p>
          <div className="grid gap-1.5">
            {blockKinds.map((block) => (
              <Button
                key={block.kind}
                type="button"
                variant="outline"
                size="sm"
                className="justify-start"
                onClick={() => addBlock(block.kind, block.label)}
              >
                <Plus />
                {block.label}
              </Button>
            ))}
          </div>
        </aside>

        <section className="bg-muted/30 min-w-0 flex-1">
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
            <Background className="!bg-transparent" gap={24} />
            <MiniMap pannable zoomable />
            <Controls />
          </ReactFlow>
        </section>

        <aside className="w-72 shrink-0 overflow-auto border-l p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Properties
            </p>
            {selectedNode || selectedEdge ? (
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={deleteSelected}
                aria-label="Delete selected"
                className="text-destructive hover:text-destructive"
              >
                <Trash2 />
              </Button>
            ) : null}
          </div>

          {selectedNode ? (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="block-label">Block label</Label>
                <Input
                  id="block-label"
                  value={selectedNode.data.label}
                  onChange={(event) => updateSelectedNode({ label: event.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="block-note">Note</Label>
                <Input
                  id="block-note"
                  value={selectedNode.data.note ?? ''}
                  onChange={(event) => updateSelectedNode({ note: event.target.value })}
                />
              </div>
            </div>
          ) : selectedEdge ? (
            <div className="grid gap-2">
              <Label htmlFor="arrow-label">Arrow label</Label>
              <Input
                id="arrow-label"
                value={(selectedEdge.data?.label ?? selectedEdge.label ?? '').toString()}
                onChange={(event) => updateSelectedEdgeLabel(event.target.value)}
              />
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">Select a block or arrow.</p>
          )}
        </aside>
      </div>

      <ShareModal diagram={diagram} open={isShareOpen} onOpenChange={setIsShareOpen} />
    </main>
  );
}
