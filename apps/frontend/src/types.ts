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
};

export type PaymentNode = Node<PaymentNodeData>;
export type PaymentEdge = Edge<PaymentEdgeData>;

export type Diagram = {
  id?: string;
  publicId?: string;
  title: string;
  nodes: PaymentNode[];
  edges: PaymentEdge[];
  createdAt?: string;
  updatedAt?: string;
};
