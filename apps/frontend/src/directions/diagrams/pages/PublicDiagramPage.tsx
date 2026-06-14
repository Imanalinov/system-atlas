import { Background, ReactFlow } from '@xyflow/react';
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

  const nodes = useMemo(() => diagram?.nodes.map((node) => ({ ...node, draggable: false })) ?? [], [diagram]);
  const edges = diagram?.edges ?? [];

  if (error) {
    return (
      <main className="public-page">
        <div className="public-empty">{error}</div>
      </main>
    );
  }

  if (!diagram) {
    return (
      <main className="public-page">
        <div className="public-empty">Loading diagram...</div>
      </main>
    );
  }

  return (
    <main className="public-page">
      <header className="public-header">
        <div>
          <p className="eyebrow">Payment flow</p>
          <h1>{diagram.title}</h1>
        </div>
      </header>
      <section className="public-canvas" aria-label={diagram.title}>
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
          <Background color="#edf1f6" gap={28} />
        </ReactFlow>
      </section>
      <a className="public-branding" href={window.location.origin} target="_blank" rel="noreferrer">
        Powered by System Atlas
      </a>
    </main>
  );
}
