// Проверяет выдачу версионированного каталога системных паттернов.

import { PatternsService } from './patterns.service';

describe('PatternsService', () => {
  it('lists the versioned payment flow pattern for editor insertion', () => {
    const service = new PatternsService();

    expect(service.list()).toEqual([
      expect.objectContaining({
        key: 'payment-flow',
        name: 'Card payment flow',
        version: 3,
        nodes: expect.arrayContaining([
          expect.objectContaining({ title: 'Payment API' }),
          expect.objectContaining({ title: '3DS / ACS' }),
        ]),
        edges: expect.arrayContaining([
          expect.objectContaining({ label: 'POST /payments' }),
          expect.objectContaining({
            key: 'create-payment',
            metadata: expect.objectContaining({
              flowQuestion: 'Is 3DS required?',
              flowBranches: expect.arrayContaining([
                expect.objectContaining({ targetEdgeId: 'three-ds-challenge' }),
                expect.objectContaining({ targetEdgeId: 'authorize-capture' }),
              ]),
            }),
          }),
          expect.objectContaining({
            label: 'Payment result',
            metadata: expect.objectContaining({ waypoints: expect.any(Array) }),
          }),
        ]),
      }),
    ]);
  });
});
