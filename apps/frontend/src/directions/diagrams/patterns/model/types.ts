// Подмодуль diagrams: Описывает read-only system patterns, которые вставляются в canvas как независимые группы.

export type DiagramPattern = {
  key: string;
  name: string;
  version: number;
  description: string;
  nodes: Array<{
    key: string;
    presetId: string;
    type: string;
    title: string;
    description?: string;
    positionX: number;
    positionY: number;
    metadata?: Record<string, unknown>;
  }>;
  edges: Array<{
    key: string;
    source: string;
    target: string;
    label?: string;
    metadata?: Record<string, unknown>;
  }>;
};
