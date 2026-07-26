// Хранит REST-типы управления списком диаграмм внутри diagram-проекта.

export type DiagramSummary = {
  id: string;
  projectId: string;
  name: string;
  description?: string | null;
  previewImage?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type CreateDiagramPayload = {
  name: string;
  description?: string;
};
