import type { Diagram, PaymentEdge, PaymentNode, PaymentNodeKind } from '../types/payment';

const node = (
  id: string,
  label: string,
  kind: PaymentNodeKind,
  x: number,
  y: number,
  note?: string,
): PaymentNode => ({
  id,
  type: 'paymentNode',
  position: { x, y },
  data: { label, kind, note },
});

const edge = (id: string, source: string, target: string, label: string): PaymentEdge => ({
  id,
  source,
  target,
  label,
  type: 'smoothstep',
  markerEnd: { type: 'arrowclosed' },
  data: { label },
});

export const createPaymentTemplate = (): Diagram => ({
  title: 'One-stage card payment',
  nodes: [
    node('customer', 'Customer', 'actor', 0, 120, 'Starts checkout'),
    node('checkout', 'Merchant Frontend / Checkout Page', 'merchant', 260, 120, 'Collects card details'),
    node('backend', 'Merchant Backend', 'backend', 560, 120, 'Creates payment'),
    node('payment-api', 'Payment API', 'payment', 860, 120, 'Immediate capture'),
    node('bank', 'Bank / Card Network', 'bank', 1160, 120, 'Authorization'),
    node('acs', '3DS Provider / Issuer ACS', 'optional', 860, 330, 'Optional challenge'),
    node('webhook', 'Webhook Endpoint', 'webhook', 560, 330, 'Status update'),
    node('database', 'Merchant Database / Order System', 'database', 260, 330, 'Order state'),
  ],
  edges: [
    edge('e-customer-checkout', 'customer', 'checkout', 'Enter card'),
    edge('e-checkout-backend', 'checkout', 'backend', 'Submit payment'),
    edge('e-backend-payment', 'backend', 'payment-api', 'Create + capture'),
    edge('e-payment-bank', 'payment-api', 'bank', 'Authorize'),
    edge('e-payment-acs', 'payment-api', 'acs', 'Optional 3DS'),
    edge('e-acs-payment', 'acs', 'payment-api', 'Result'),
    edge('e-payment-webhook', 'payment-api', 'webhook', 'Succeeded / failed'),
    edge('e-webhook-database', 'webhook', 'database', 'Update order'),
    edge('e-backend-database', 'backend', 'database', 'Create order'),
  ],
});
