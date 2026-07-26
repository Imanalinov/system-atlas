// Передаёт core-модулю definitions направлений, собранные в app composition root.

import type { ReactNode } from 'react';
import type { ProjectDirectionRegistry } from './projectDirection';
import { ProjectDirectionsContext } from './projectDirectionsContext';

export function ProjectDirectionsProvider({
  children,
  registry,
}: {
  children: ReactNode;
  registry: ProjectDirectionRegistry;
}) {
  return (
    <ProjectDirectionsContext.Provider value={registry}>
      {children}
    </ProjectDirectionsContext.Provider>
  );
}
