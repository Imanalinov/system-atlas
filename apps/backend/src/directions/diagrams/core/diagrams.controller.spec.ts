// Подмодуль diagrams: Проверяет route-level ограничение частоты полного сохранения диаграммы.
import {
  DIAGRAM_SAVE_RATE_LIMIT,
  DIAGRAM_SAVE_RATE_WINDOW_MS,
} from './diagram-limits.constants';
import { DiagramsController } from './diagrams.controller';

describe('DiagramsController save throttling', () => {
  it('limits PUT saves to 60 requests per minute', () => {
    const handler = DiagramsController.prototype.replaceContent;

    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', handler)).toBe(
      DIAGRAM_SAVE_RATE_LIMIT,
    );
    expect(Reflect.getMetadata('THROTTLER:TTLdefault', handler)).toBe(
      DIAGRAM_SAVE_RATE_WINDOW_MS,
    );
  });
});
