import { ArrowRight, FileText } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createDiagramFromTemplate } from '../api/diagrams';

export function HomePage() {
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);

  const createDiagram = async () => {
    setIsCreating(true);
    const diagram = await createDiagramFromTemplate();
    navigate(`/editor/${diagram.id}`);
  };

  return (
    <main className="home-page">
      <section className="home-shell">
        <div className="home-copy">
          <p className="eyebrow">System Atlas</p>
          <h1>Payment flow diagrams for technical docs</h1>
          <p>
            Start with a polished one-stage card payment template, edit it on canvas, then share a
            public iframe.
          </p>
          <button className="primary-button" type="button" onClick={createDiagram} disabled={isCreating}>
            <FileText size={18} />
            {isCreating ? 'Creating...' : 'Create payment flow diagram'}
            <ArrowRight size={18} />
          </button>
        </div>

        <div className="home-preview" aria-label="Payment flow preview">
          <div className="preview-row">
            <span>Customer</span>
            <span>Checkout</span>
            <span>Payment API</span>
          </div>
          <div className="preview-line" />
          <div className="preview-row preview-row--lower">
            <span>Optional 3DS</span>
            <span>Webhook</span>
            <span>Order system</span>
          </div>
        </div>
      </section>
    </main>
  );
}
