// Проверяет подключение независимых направлений только через frontend composition root.

import { describe, expect, it } from 'vitest';
import { projectDirections } from './projectDirections';

describe('project directions composition', () => {
  it('registers diagrams and system-map as independently openable directions', () => {
    expect(projectDirections.resolve('DIAGRAM')?.openProject).toBeTypeOf(
      'function',
    );
    expect(projectDirections.resolve('SYSTEM_MAP')?.openProject).toBeTypeOf(
      'function',
    );
  });

  it('keeps unimplemented directions unavailable', () => {
    expect(projectDirections.resolve('INFRASTRUCTURE')?.openProject).toBe(
      undefined,
    );
  });
});
