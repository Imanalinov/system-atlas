import type { EditorDiagram } from '../types/editor';

// Пустая диаграмма: пользователь строит схему с нуля, без пресета.
export const createBlankDiagram = (): EditorDiagram => ({
  title: 'Untitled diagram',
  nodes: [],
  edges: [],
});
