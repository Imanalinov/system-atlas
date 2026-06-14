// Отвечает за типы editor модуля и diagram canvas DTO.

import type { Node } from '@xyflow/react';

export type DiagramCanvasLayout = {
  id: string;
  diagramId: string;
  viewportX: number;
  viewportY: number;
  zoom: number;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

export type DiagramNode = {
  id: string;
  diagramId: string;
  type: string;
  title: string;
  description?: string | null;
  positionX: number;
  positionY: number;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

export type DiagramEdge = {
  id: string;
  diagramId: string;
  sourceNodeId: string;
  targetNodeId: string;
  label?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

export type DiagramDetail = {
  id: string;
  projectId: string;
  name: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  layout?: DiagramCanvasLayout | null;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
};

export type CanvasNodeData = Record<string, unknown> & {
  type: string;
  title: string;
  description?: string | null;
};

export type CanvasFlowNode = Node<CanvasNodeData, 'diagramNode'>;
