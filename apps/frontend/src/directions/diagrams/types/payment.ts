import type { Edge, Node } from '@xyflow/react';

export type PaymentNodeKind =
  | 'actor'
  | 'merchant'
  | 'backend'
  | 'payment'
  | 'bank'
  | 'optional'
  | 'webhook'
  | 'database';

export type PaymentNodeData = {
  label: string;
  kind: PaymentNodeKind;
  note?: string;
};

export type PaymentEdgeData = {
  label?: string;
  // Позиция подписи вдоль линии: 0 — у source, 1 — у target, по умолчанию 0.5.
  labelPosition?: number;
};

export type PaymentNode = Node<PaymentNodeData>;
export type PaymentEdge = Edge<PaymentEdgeData>;

export type Diagram = {
  id?: string;
  title: string;
  nodes: PaymentNode[];
  edges: PaymentEdge[];
  createdAt?: string;
  updatedAt?: string;
};
