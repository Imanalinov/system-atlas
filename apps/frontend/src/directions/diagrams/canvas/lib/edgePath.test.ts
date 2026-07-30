// Подмодуль diagrams: Тесты геометрии пути связи: скруглённая ломаная и осевой снап точки перегиба.

import { describe, expect, it } from 'vitest';
import {
  removeWaypointAt,
  snapPointToNeighbors,
  toRoundedPolyline,
} from './edgePath';

describe('toRoundedPolyline', () => {
  it('без углов рисует прямой отрезок', () => {
    expect(
      toRoundedPolyline([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ]),
    ).toBe('M 0,0 L 100,0');
  });

  it('скругляет угол квадратичной кривой через точку угла', () => {
    const path = toRoundedPolyline(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
      ],
      8,
    );
    // Вход в скругление за 8px до угла, выход — через 8px после, угол — контрольная точка Q.
    expect(path).toBe('M 0,0 L 92,0 Q 100,0 100,8 L 100,100');
  });

  it('клампит радиус к половине короткого сегмента', () => {
    const path = toRoundedPolyline(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 100 },
      ],
      8,
    );
    // Входной сегмент 10px → радиус 5, а не 8.
    expect(path).toBe('M 0,0 L 5,0 Q 10,0 10,5 L 10,100');
  });

  it('совпадающие точки не ломают путь (углы без длины идут как L)', () => {
    const path = toRoundedPolyline([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]);
    expect(path).toBe('M 0,0 L 0,0 L 100,0');
  });

  it('пустой и одноточечный ввод дают пустой путь', () => {
    expect(toRoundedPolyline([])).toBe('');
    expect(toRoundedPolyline([{ x: 1, y: 2 }])).toBe('');
  });
});

describe('snapPointToNeighbors', () => {
  const neighbors = [
    { x: 100, y: 50 },
    { x: 300, y: 200 },
  ];

  it('прилипает по осям к ближайшему соседу в пределах порога', () => {
    expect(snapPointToNeighbors({ x: 104, y: 197 }, neighbors, 6)).toEqual({
      x: 100,
      y: 200,
    });
  });

  it('вне порога точка не меняется', () => {
    expect(snapPointToNeighbors({ x: 150, y: 120 }, neighbors, 6)).toEqual({
      x: 150,
      y: 120,
    });
  });

  it('оси снапятся независимо', () => {
    expect(snapPointToNeighbors({ x: 298, y: 120 }, neighbors, 6)).toEqual({
      x: 300,
      y: 120,
    });
  });
});

describe('removeWaypointAt', () => {
  it('удаляет единственный угол и возвращает пустой маршрут для выравнивания связи', () => {
    expect(removeWaypointAt([{ x: 100, y: 50 }], 0)).toEqual([]);
  });

  it('оставляет остальные углы без изменения', () => {
    expect(
      removeWaypointAt(
        [
          { x: 100, y: 50 },
          { x: 200, y: 150 },
        ],
        0,
      ),
    ).toEqual([{ x: 200, y: 150 }]);
  });
});
