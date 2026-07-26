// Подмодуль diagrams: Рисует magnetic guides в координатах viewport React Flow.

import { ViewportPortal } from '@xyflow/react';
import type { AlignmentGuide } from '@/directions/diagrams/canvas/model/alignmentGuide';

export function AlignmentGuides({ guides }: { guides: AlignmentGuide[] }) {
  if (guides.length === 0) return null;

  return (
    <ViewportPortal>
      {guides.map((guide) =>
        guide.axis === 'x' ? (
          <div
            key={`x:${guide.position}`}
            className="bg-primary pointer-events-none absolute z-[1000] w-px"
            style={{ left: guide.position, top: -100000, height: 200000 }}
          />
        ) : (
          <div
            key={`y:${guide.position}`}
            className="bg-primary pointer-events-none absolute z-[1000] h-px"
            style={{ top: guide.position, left: -100000, width: 200000 }}
          />
        ),
      )}
    </ViewportPortal>
  );
}
