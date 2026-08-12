// Проверяет подписи целевых шагов для настройки развилок Flow.

import { describe, expect, it } from 'vitest';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';
import { getFlowStepTargetPresentation } from './flowStepPresentation';

const createEdge = (
  data: CanvasFlowEdge['data'],
  source = 'checkout',
  target = 'payment-service',
): CanvasFlowEdge => ({
  id: 'authorize',
  source,
  target,
  type: 'labeled',
  data,
});

describe('getFlowStepTargetPresentation', () => {
  const nodeTitles = new Map([
    ['checkout', 'Checkout'],
    ['payment-service', 'Payment service'],
  ]);

  it('combines the step number, explicit title, and block route', () => {
    expect(
      getFlowStepTargetPresentation({
        edge: createEdge({ flowTitle: 'Authorize payment' }),
        nodeTitles,
        defaultTitle: 'Step 3',
      }),
    ).toEqual({
      heading: 'Step 3 · Authorize payment',
      route: 'Checkout → Payment service',
      searchText: 'Step 3 · Authorize payment Checkout → Payment service',
    });
  });

  it('uses the arrow label when the Flow title is missing', () => {
    expect(
      getFlowStepTargetPresentation({
        edge: createEdge({ label: 'POST /payments' }),
        nodeTitles,
        defaultTitle: 'Step 3',
      }).heading,
    ).toBe('Step 3 · POST /payments');
  });

  it('keeps an unnamed step understandable and falls back to node ids', () => {
    expect(
      getFlowStepTargetPresentation({
        edge: createEdge({}, 'unknown-source', 'unknown-target'),
        nodeTitles,
        defaultTitle: 'Step 3',
      }),
    ).toEqual({
      heading: 'Step 3',
      route: 'unknown-source → unknown-target',
      searchText: 'Step 3 unknown-source → unknown-target',
    });
  });
});
