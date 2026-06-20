import type { Diagram } from '../types/payment';

// Пустая диаграмма: пользователь строит схему с нуля, без пресета.
export const createBlankDiagram = (): Diagram => ({
  title: 'Untitled diagram',
  nodes: [],
  edges: [],
});
