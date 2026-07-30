// Подмодуль diagrams: Регрессионные тесты безопасного размещения подписи связи у блоков.

import { describe, expect, it } from 'vitest';
import { isEdgeLabelClearOfNodes } from './edgeLabelPlacement';

const sourceNode = {
  x: 0,
  y: 0,
  width: 100,
  height: 80,
};

const targetNode = {
  x: 300,
  y: 0,
  width: 100,
  height: 80,
};

describe('isEdgeLabelClearOfNodes', () => {
  it('не допускает подпись ближе защитного зазора к source-блоку', () => {
    expect(
      isEdgeLabelClearOfNodes({
        center: { x: 115, y: 40 },
        sizePx: { width: 24, height: 16 },
        zoom: 1,
        nodes: [sourceNode, targetNode],
      }),
    ).toBe(false);
  });

  it('не допускает подпись ближе защитного зазора к target-блоку', () => {
    expect(
      isEdgeLabelClearOfNodes({
        center: { x: 285, y: 40 },
        sizePx: { width: 24, height: 16 },
        zoom: 1,
        nodes: [sourceNode, targetNode],
      }),
    ).toBe(false);
  });

  it('учитывает фактический размер подписи', () => {
    const placement = {
      center: { x: 130, y: 40 },
      zoom: 1,
      nodes: [sourceNode, targetNode],
    };

    expect(
      isEdgeLabelClearOfNodes({
        ...placement,
        sizePx: { width: 20, height: 16 },
      }),
    ).toBe(true);
    expect(
      isEdgeLabelClearOfNodes({
        ...placement,
        sizePx: { width: 60, height: 16 },
      }),
    ).toBe(false);
  });

  it('сохраняет визуальный зазор при изменении zoom', () => {
    expect(
      isEdgeLabelClearOfNodes({
        center: { x: 111.5, y: 40 },
        sizePx: { width: 40, height: 24 },
        zoom: 2,
        nodes: [sourceNode, targetNode],
      }),
    ).toBe(false);
    expect(
      isEdgeLabelClearOfNodes({
        center: { x: 112, y: 40 },
        sizePx: { width: 40, height: 24 },
        zoom: 2,
        nodes: [sourceNode, targetNode],
      }),
    ).toBe(true);
  });

  it('не блокирует позицию, пока размеры конечного блока недоступны', () => {
    expect(
      isEdgeLabelClearOfNodes({
        center: { x: 0, y: 0 },
        sizePx: { width: 100, height: 40 },
        zoom: 1,
        nodes: [null],
      }),
    ).toBe(true);
  });
});
