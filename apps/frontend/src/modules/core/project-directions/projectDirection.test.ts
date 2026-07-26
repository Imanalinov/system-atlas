// Проверяет registry product directions и безопасный fallback старых проектов без type.

import { Network } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import {
  createProjectDirectionRegistry,
  loadProjectCards,
  type ProjectDirectionDefinition,
} from './projectDirection';
import type { Project } from '../types';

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

  it('loads card data once per direction instead of once per project', async () => {
    const loadDiagramCards = vi.fn().mockResolvedValue({
      'diagram-1': { itemCount: 2 },
      'diagram-2': { itemCount: 1 },
    });
    const loadSystemMapCards = vi.fn().mockResolvedValue({
      'system-map-1': { itemCount: 4 },
    });
    const registry = createProjectDirectionRegistry([
      { ...diagramDirection, loadCards: loadDiagramCards },
      {
        type: 'SYSTEM_MAP',
        typeLabelKey: 'system-map',
        icon: Network,
        loadCards: loadSystemMapCards,
      },
    ]);
    const project = (id: string, type: Project['type']): Project => ({
      id,
      workspaceId: 'workspace-1',
      type,
      name: id,
      accessMode: 'INHERIT',
    });
    const projects = [
      project('diagram-1', 'DIAGRAM'),
      project('diagram-2', 'DIAGRAM'),
      project('system-map-1', 'SYSTEM_MAP'),
    ];

    await expect(loadProjectCards(registry, projects)).resolves.toEqual({
      'diagram-1': { itemCount: 2 },
      'diagram-2': { itemCount: 1 },
      'system-map-1': { itemCount: 4 },
    });
    expect(loadDiagramCards).toHaveBeenCalledTimes(1);
    expect(loadDiagramCards).toHaveBeenCalledWith(projects.slice(0, 2));
    expect(loadSystemMapCards).toHaveBeenCalledTimes(1);
    expect(loadSystemMapCards).toHaveBeenCalledWith(projects.slice(2));
  });
});
