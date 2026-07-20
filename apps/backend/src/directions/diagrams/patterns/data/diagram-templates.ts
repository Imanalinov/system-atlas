// Подмодуль diagrams: Хранит версионируемые системные шаблоны диаграмм; frontend передаёт только стабильный key.

export const DIAGRAM_TEMPLATE_KEYS = ['payment-flow'] as const;
export type DiagramTemplateKey = (typeof DIAGRAM_TEMPLATE_KEYS)[number];

export type DiagramTemplate = {
  key: DiagramTemplateKey;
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
    source: string;
    target: string;
    label?: string;
    metadata?: Record<string, unknown>;
  }>;
  layout: {
    viewportX: number;
    viewportY: number;
    zoom: number;
  };
};

const presetIds = {
  client: '0b000000-0000-7000-8000-000000000001',
  merchant: '0b000000-0000-7000-8000-000000000002',
  gateway: '0b000000-0000-7000-8000-000000000003',
  bank: '0b000000-0000-7000-8000-000000000004',
  threeDs: '0b000000-0000-7000-8000-000000000005',
  webhook: '0b000000-0000-7000-8000-000000000006',
} as const;

const edgeMetadata = (extra: Record<string, unknown> = {}) => ({
  sourceHandle: 'right',
  targetHandle: 'left',
  markerStart: 'none',
  markerEnd: 'arrowclosed',
  ...extra,
});

const paymentFlowTemplate: DiagramTemplate = {
  key: 'payment-flow',
  name: 'Card payment flow',
  version: 2,
  description:
    'One-stage card payment with immediate capture, optional 3DS, webhook update and a minimal failure path.',
  nodes: [
    {
      key: 'client',
      presetId: presetIds.client,
      type: 'client',
      title: 'Client',
      description: 'Starts checkout',
      positionX: 0,
      positionY: 180,
      metadata: { fields: { channel: 'Web' } },
    },
    {
      key: 'merchant',
      presetId: presetIds.merchant,
      type: 'merchant-backend',
      title: 'Merchant backend',
      description: 'Creates and tracks the payment',
      positionX: 320,
      positionY: 180,
      metadata: { fields: { environment: 'Production' } },
    },
    {
      key: 'gateway',
      presetId: presetIds.gateway,
      type: 'payment-gateway',
      title: 'Payment API',
      description: 'Authorizes and captures',
      positionX: 760,
      positionY: 180,
      metadata: { fields: { provider: 'Payment platform' } },
    },
    {
      key: 'three-ds',
      presetId: presetIds.threeDs,
      type: 'threeds-acs',
      title: '3DS / ACS',
      description: 'Optional cardholder challenge',
      positionX: 1200,
      positionY: 20,
    },
    {
      key: 'bank',
      presetId: presetIds.bank,
      type: 'bank-psp',
      title: 'Bank / card network',
      description: 'Approves or declines',
      positionX: 1200,
      positionY: 300,
      metadata: { fields: { provider: 'Acquiring bank' } },
    },
    {
      key: 'webhook',
      presetId: presetIds.webhook,
      type: 'webhook-endpoint',
      title: 'Webhook endpoint',
      description: 'Receives the final status',
      positionX: 760,
      positionY: 540,
      metadata: {
        fields: {
          url: 'https://merchant.example/webhooks/payments',
          events: 'payment.succeeded, payment.failed',
          signed: true,
        },
      },
    },
  ],
  edges: [
    {
      source: 'client',
      target: 'merchant',
      label: 'Checkout',
      metadata: edgeMetadata({ flowOrder: 0, flowTitle: 'Start checkout' }),
    },
    {
      source: 'merchant',
      target: 'gateway',
      label: 'POST /payments',
      metadata: edgeMetadata({ flowOrder: 1, flowTitle: 'Create payment' }),
    },
    {
      source: 'gateway',
      target: 'three-ds',
      label: 'Optional challenge',
      metadata: edgeMetadata({ lineStyle: 'dashed', color: 'violet' }),
    },
    {
      source: 'three-ds',
      target: 'bank',
      label: 'Authentication result',
      metadata: edgeMetadata({ sourceHandle: 'bottom', targetHandle: 'top' }),
    },
    {
      source: 'gateway',
      target: 'bank',
      label: 'Authorize & capture',
      metadata: edgeMetadata({
        flowOrder: 2,
        flowTitle: 'Authorize and capture',
      }),
    },
    {
      source: 'bank',
      target: 'gateway',
      label: 'Approved',
      metadata: edgeMetadata({
        sourceHandle: 'left',
        targetHandle: 'right',
        labelPosition: 0.36,
        waypoints: [
          { x: 1120, y: 430 },
          { x: 1060, y: 430 },
        ],
        flowOrder: 3,
        flowTitle: 'Receive approval',
      }),
    },
    {
      source: 'gateway',
      target: 'merchant',
      label: 'Payment result',
      metadata: edgeMetadata({
        sourceHandle: 'left',
        targetHandle: 'right',
        labelPosition: 0.55,
        waypoints: [
          { x: 690, y: 350 },
          { x: 610, y: 350 },
        ],
        flowOrder: 4,
        flowTitle: 'Return payment result',
      }),
    },
    {
      source: 'gateway',
      target: 'webhook',
      label: 'payment.succeeded',
      metadata: edgeMetadata({
        sourceHandle: 'bottom',
        targetHandle: 'top',
        flowOrder: 5,
        flowTitle: 'Send status webhook',
      }),
    },
    {
      source: 'webhook',
      target: 'merchant',
      label: 'Update order status',
      metadata: edgeMetadata({
        sourceHandle: 'left',
        targetHandle: 'bottom',
        flowOrder: 6,
        flowTitle: 'Update merchant state',
      }),
    },
    {
      source: 'bank',
      target: 'merchant',
      label: 'Payment failed',
      metadata: edgeMetadata({
        sourceHandle: 'bottom',
        targetHandle: 'bottom',
        lineStyle: 'dashed',
        color: 'red',
        waypoints: [
          { x: 1300, y: 500 },
          { x: 440, y: 500 },
        ],
      }),
    },
  ],
  layout: {
    viewportX: 0,
    viewportY: 0,
    zoom: 0.85,
  },
};

const templates = new Map<DiagramTemplateKey, DiagramTemplate>([
  [paymentFlowTemplate.key, paymentFlowTemplate],
]);

export const listDiagramTemplates = () => [...templates.values()];
