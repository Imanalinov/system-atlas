// Проверяет, что служебные адреса модуля core попадают в его layout.

import { matchRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { createMainRoutes } from './routes';

describe('createMainRoutes', () => {
  it('renders the layout on the bare /main address', () => {
    const routes = [createMainRoutes({ workspaceSettingsRoutes: [] })];

    const matches = matchRoutes(routes, '/main');

    // main -> layout -> index: без index-маршрута layout не монтируется и экран пустой.
    expect(matches).toHaveLength(3);
    expect(matches?.[2].route.index).toBe(true);
  });
});
