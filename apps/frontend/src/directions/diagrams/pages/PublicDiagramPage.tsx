// Отвечает за публичный просмотр опубликованной схемы.

import { Background, ReactFlow } from '@xyflow/react';
import { Hexagon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getPublicDiagram } from '../api/diagrams';
import { PaymentNodeComponent } from '../components/PaymentNode';
import type { Diagram } from '../types/payment';

const nodeTypes = { paymentNode: PaymentNodeComponent };

export function PublicDiagramPage() {
  const { publicId } = useParams();
  const [diagram, setDiagram] = useState<Diagram | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!publicId) return;
    getPublicDiagram(publicId)
      .then(setDiagram)
      .catch(() => setError('Diagram not found'));
  }, [publicId]);

  const nodes = useMemo(
    () => diagram?.nodes.map((node) => ({ ...node, draggable: false })) ?? [],
    [diagram],
  );
  const edges = diagram?.edges ?? [];

  if (error || !diagram) {
    return (
      <main className="bg-background flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground text-sm">{error || 'Loading diagram...'}</p>
      </main>
    );
  }

  return (
    <main className="bg-background flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b px-6 py-4">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Payment flow
          </p>
          <h1 className="text-lg font-semibold tracking-tight">{diagram.title}</h1>
        </div>
      </header>

      <section className="flex-1" aria-label={diagram.title}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          panOnDrag={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background className="!bg-transparent" gap={28} />
        </ReactFlow>
      </section>

      <a
        className="text-muted-foreground hover:text-foreground flex items-center justify-center gap-1.5 border-t py-3 text-xs transition-colors"
        href={window.location.origin}
        target="_blank"
        rel="noreferrer"
      >
        <Hexagon className="size-3.5" />
        Powered by System Atlas
      </a>
    </main>
  );
}
