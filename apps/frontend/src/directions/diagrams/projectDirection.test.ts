// Проверяет create/open/card behavior DIAGRAM-направления через публичный REST-контракт.

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Project } from '@/modules/core/types';
import { diagramsProjectDirection } from './projectDirection';

const project: Project = {
  id: 'project-1',
  workspaceId: 'workspace-1',
  type: 'DIAGRAM',
  name: 'Payments',
  accessMode: 'INHERIT',
};

const jsonResponse = (value: unknown) =>
  new Response(JSON.stringify(value), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

describe('diagrams project direction', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates a DIAGRAM project, its first diagram and returns the editor path', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(project))
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'diagram-1',
          projectId: project.id,
          name: 'Untitled 1',
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      diagramsProjectDirection.createProject?.(project.workspaceId),
    ).resolves.toBe('/diagrams/editor/diagram-1');
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/v1/workspaces/workspace-1/projects',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ type: 'DIAGRAM' }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/v1/projects/project-1/diagrams',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'Untitled 1' }),
      }),
    );
  });

  it('opens an existing diagram without creating another one', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse([
        {
          id: 'diagram-2',
          projectId: project.id,
          name: 'Existing',
        },
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      diagramsProjectDirection.openProject?.(project, {
        canCreateContent: true,
      }),
    ).resolves.toBe('/diagrams/editor/diagram-2');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('uses the empty read-only route when a viewer cannot create content', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      diagramsProjectDirection.openProject?.(project, {
        canCreateContent: false,
      }),
    ).resolves.toBe('/diagrams/projects/project-1/empty');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('creates the first diagram when an editable project is empty', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'diagram-created',
          projectId: project.id,
          name: 'Untitled 1',
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      diagramsProjectDirection.openProject?.(project, {
        canCreateContent: true,
      }),
    ).resolves.toBe('/diagrams/editor/diagram-created');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('loads all direction-neutral card data with one workspace request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse([
        {
          projectId: project.id,
          previewImage: 'data:image/png;base64,preview',
          itemCount: 2,
        },
        {
          projectId: 'project-2',
          previewImage: null,
          itemCount: 0,
        },
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      diagramsProjectDirection.loadCards?.([
        project,
        { ...project, id: 'project-2' },
      ]),
    ).resolves.toEqual({
      [project.id]: {
        previewImage: 'data:image/png;base64,preview',
        itemCount: 2,
      },
      'project-2': {
        previewImage: null,
        itemCount: 0,
      },
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/workspaces/workspace-1/diagram-project-card-summaries',
      expect.any(Object),
    );
  });
});
