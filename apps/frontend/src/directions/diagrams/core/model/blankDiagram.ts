// Подмодуль core: создаёт пустую каноническую диаграмму.

import type { EditorDiagram } from '@/directions/diagrams/core/model/editor';

// Пустая диаграмма: пользователь строит схему с нуля, без пресета.
export const createBlankDiagram = (): EditorDiagram => ({
  title: 'Untitled diagram',
  nodes: [],
  edges: [],
});
