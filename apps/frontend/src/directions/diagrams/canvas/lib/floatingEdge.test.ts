// Подмодуль diagrams: Тесты геометрии «плавающей» привязки связи: ближайшая сторона, центры сторон, авто-стороны.

import { describe, expect, it } from 'vitest';
import {
  autoEdgeSides,
  closestSideToPoint,
  findNodeAtPoint,
  nodeToRect,
  rectCenter,
  rectContainsPoint,
  sideCenter,
  type NodeRect,
} from './floatingEdge';

const rect: NodeRect = { x: 100, y: 100, width: 200, height: 100 };

describe('nodeToRect', () => {
  it('строит прямоугольник из measured-габаритов', () => {
    expect(
      nodeToRect({
        position: { x: 10, y: 20 },
        measured: { width: 160, height: 52 },
      }),
    ).toEqual({ x: 10, y: 20, width: 160, height: 52 });
  });

  it('откатывается на явные width/height и даёт null без размеров', () => {
    expect(
      nodeToRect({ position: { x: 0, y: 0 }, width: 80, height: 40 }),
    ).toEqual({
      x: 0,
      y: 0,
      width: 80,
      height: 40,
    });
    expect(nodeToRect({ position: { x: 0, y: 0 } })).toBeNull();
  });
});

describe('closestSideToPoint', () => {
  it('выбирает сторону по направлению на точку', () => {
    expect(closestSideToPoint(rect, { x: 400, y: 150 })).toBe('right');
    expect(closestSideToPoint(rect, { x: 0, y: 150 })).toBe('left');
    expect(closestSideToPoint(rect, { x: 200, y: 0 })).toBe('top');
    expect(closestSideToPoint(rect, { x: 200, y: 300 })).toBe('bottom');
  });

  it('нормирует смещения полуразмерами: у широкого блока побеждает вертикаль', () => {
    // Точка на 60 правее и на 60 ниже центра: для блока 200x100 вертикальное
    // смещение относительно полувысоты больше, чем горизонтальное к полуширине.
    expect(closestSideToPoint(rect, { x: 260, y: 210 })).toBe('bottom');
  });
});

describe('sideCenter / rectCenter', () => {
  it('возвращает центры сторон и центр прямоугольника', () => {
    expect(rectCenter(rect)).toEqual({ x: 200, y: 150 });
    expect(sideCenter(rect, 'top')).toEqual({ x: 200, y: 100 });
    expect(sideCenter(rect, 'bottom')).toEqual({ x: 200, y: 200 });
    expect(sideCenter(rect, 'left')).toEqual({ x: 100, y: 150 });
    expect(sideCenter(rect, 'right')).toEqual({ x: 300, y: 150 });
  });
});

describe('rectContainsPoint / findNodeAtPoint', () => {
  it('определяет попадание точки в прямоугольник', () => {
    expect(rectContainsPoint(rect, { x: 100, y: 150 })).toBe(true);
    expect(rectContainsPoint(rect, { x: 300, y: 200 })).toBe(true);
    expect(rectContainsPoint(rect, { x: 99, y: 150 })).toBe(false);
  });

  it('находит target-ноду под точкой и пропускает source-ноду', () => {
    const nodes = [
      {
        id: 'source',
        position: { x: 0, y: 0 },
        measured: { width: 120, height: 80 },
      },
      {
        id: 'target',
        position: { x: 200, y: 100 },
        measured: { width: 160, height: 90 },
      },
    ];

    expect(findNodeAtPoint(nodes, { x: 220, y: 120 }, 'source')?.id).toBe(
      'target',
    );
    expect(findNodeAtPoint(nodes, { x: 20, y: 20 }, 'source')).toBeUndefined();
  });
});

describe('autoEdgeSides', () => {
  const sourceRect: NodeRect = { x: 0, y: 0, width: 100, height: 50 };
  const targetRect: NodeRect = { x: 300, y: 0, width: 100, height: 50 };

  it('без waypoints концы тянутся к центру противоположной ноды', () => {
    expect(autoEdgeSides(sourceRect, targetRect)).toEqual({
      source: 'right',
      target: 'left',
    });
  });

  it('с waypoints конец тянется к соседней точке пути, а не к другой ноде', () => {
    // Первая точка под source (выход вниз), последняя слева от target (вход слева).
    const waypoints = [
      { x: 50, y: 200 },
      { x: 250, y: 25 },
    ];
    expect(autoEdgeSides(sourceRect, targetRect, waypoints)).toEqual({
      source: 'bottom',
      target: 'left',
    });
  });

  it('нода над другой даёт вертикальные стороны', () => {
    const above: NodeRect = { x: 0, y: 0, width: 100, height: 50 };
    const below: NodeRect = { x: 0, y: 300, width: 100, height: 50 };
    expect(autoEdgeSides(above, below)).toEqual({
      source: 'bottom',
      target: 'top',
    });
  });
});
