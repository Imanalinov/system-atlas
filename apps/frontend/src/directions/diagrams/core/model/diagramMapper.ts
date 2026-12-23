// Общая точка входа для преобразования диаграммы между backend DTO и canvas-моделью.

export type { UpdateDiagramPayload } from '@/directions/diagrams/core/api/contracts';
export { fromDetail, fromPublicDetail } from './diagramReader';
export { toUpdatePayload } from './diagramWriter';
