// Хранит React context definitions направлений и предоставляет его core-компонентам.

import { createContext, useContext } from 'react';
import type { ProjectDirectionRegistry } from './projectDirection';

export const ProjectDirectionsContext =
  createContext<ProjectDirectionRegistry | null>(null);

export const useProjectDirections = () => {
  const registry = useContext(ProjectDirectionsContext);
  if (!registry) {
    throw new Error(
      'useProjectDirections must be used inside ProjectDirectionsProvider',
    );
  }
  return registry;
};
