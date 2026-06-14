// Отвечает за стартовый лендинг создания payment-схемы из шаблона.

import { ArrowRight, FileText } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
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
    <main className="bg-background flex min-h-screen items-center justify-center px-4 py-10">
      <section className="grid max-w-xl gap-5 text-center">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          System Atlas
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Payment flow diagrams for technical docs
        </h1>
        <p className="text-muted-foreground">
          Start with a polished one-stage card payment template, edit it on canvas, then share a
          public iframe.
        </p>
        <div className="flex justify-center">
          <Button type="button" size="lg" onClick={createDiagram} disabled={isCreating}>
            <FileText />
            {isCreating ? 'Creating...' : 'Create payment flow diagram'}
            <ArrowRight />
          </Button>
        </div>
      </section>
    </main>
  );
}
