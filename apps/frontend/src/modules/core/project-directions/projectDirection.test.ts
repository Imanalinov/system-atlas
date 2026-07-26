// Проверяет registry product directions и безопасный fallback старых проектов без type.

import { Network } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import {
  createProjectDirectionRegistry,
  type ProjectDirectionDefinition,
} from './projectDirection';

const diagramDirection: ProjectDirectionDefinition = {
  type: 'DIAGRAM',
  typeLabelKey: 'diagram',
  icon: Network,
  primary: true,
};

describe('project direction registry', () => {
  it('resolves registered types and falls back only for a missing legacy type', () => {
    const systemMapDirection: ProjectDirectionDefinition = {
      type: 'SYSTEM_MAP',
      typeLabelKey: 'system-map',
      icon: Network,
    };
    const registry = createProjectDirectionRegistry([
      diagramDirection,
      systemMapDirection,
    ]);

    expect(registry.resolve('SYSTEM_MAP')).toBe(systemMapDirection);
    expect(registry.resolve()).toBe(diagramDirection);
    expect(registry.resolve('INFRASTRUCTURE')).toBeUndefined();
  });

  it('rejects duplicate project types', () => {
    expect(() =>
      createProjectDirectionRegistry([
        diagramDirection,
        { ...diagramDirection, primary: false },
      ]),
    ).toThrow('Duplicate project direction: DIAGRAM');
  });

  it('requires exactly one primary direction', () => {
    expect(() =>
      createProjectDirectionRegistry([{ ...diagramDirection, primary: false }]),
    ).toThrow('Exactly one primary project direction is required');
  });
});
