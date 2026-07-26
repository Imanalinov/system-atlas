// Проверяет route, open и batch-card behavior второго frontend-направления.

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Project } from '@/modules/core/types';
import { systemMapProjectDirection } from './projectDirection';
import { systemMapRoutes } from './routes';

const project: Project = {
  id: 'system-map-1',
  workspaceId: 'workspace-1',
  type: 'SYSTEM_MAP',
  name: 'Platform',
  accessMode: 'INHERIT',
};

const jsonResponse = (value: unknown) =>
  new Response(JSON.stringify(value), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

describe('system-map project direction', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('owns its project route and open behavior', async () => {
    await expect(
      systemMapProjectDirection.openProject?.(project, {
        canCreateContent: false,
      }),
    ).resolves.toBe('/system-map/projects/system-map-1');
    expect(systemMapRoutes.path).toBe('system-map');
    expect(systemMapRoutes.children?.[0]?.path).toBe('projects/:projectId');
  });

  it('loads all card data with one direction-owned workspace request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse([
        {
          projectId: project.id,
          itemCount: 0,
        },
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      systemMapProjectDirection.loadCards?.([
        project,
        { ...project, id: 'system-map-2' },
      ]),
    ).resolves.toEqual({
      [project.id]: {
        itemCount: 0,
      },
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/workspaces/workspace-1/system-map-project-card-summaries',
      expect.any(Object),
    );
  });
});
