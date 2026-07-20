// Проверяет операции с полосами swimlane-контейнера и сохранение нормализованных размеров.

import { describe, expect, it } from 'vitest';
import {
  addFrameLane,
  removeFrameLane,
  resizeFrameLaneDivider,
} from './frameLanes';

const lanes = [
  { id: 'a', title: 'A', ratio: 0.5 },
  { id: 'b', title: 'B', ratio: 0.5 },
];

describe('frameLanes', () => {
  it('adds a lane and keeps the total ratio equal to one', () => {
    const result = addFrameLane(lanes, 'C');

    expect(result).toHaveLength(3);
    expect(result.reduce((sum, lane) => sum + lane.ratio, 0)).toBeCloseTo(1);
    expect(result[2]?.title).toBe('C');
  });

  it('resizes adjacent lanes without changing other lanes', () => {
    const result = resizeFrameLaneDivider(
      [
        { id: 'a', title: 'A', ratio: 0.3 },
        { id: 'b', title: 'B', ratio: 0.3 },
        { id: 'c', title: 'C', ratio: 0.4 },
      ],
      0,
      0.1,
    );

    expect(result[0]?.ratio).toBeCloseTo(0.4);
    expect(result[1]?.ratio).toBeCloseTo(0.2);
    expect(result[2]?.ratio).toBeCloseTo(0.4);
  });

  it('does not remove lanes below the minimum', () => {
    expect(removeFrameLane(lanes, 'a')).toEqual(lanes);
  });
});
