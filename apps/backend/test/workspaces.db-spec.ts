// Проверяет группы и имена workspace-ресурсов с настоящими ограничениями PostgreSQL.
import { createTestApp, type TestApp, type TestUser } from './test-app';

describe('workspaces with PostgreSQL', () => {
  let testApp: TestApp;
  let owner: TestUser;
  let workspaceId: string;

  const createGroup = (name: string) =>
    testApp.call('post', `/workspaces/${workspaceId}/groups`, owner, { name });

  beforeAll(async () => {
    testApp = await createTestApp();
    owner = await testApp.registerUser('owner');
    workspaceId = await testApp.getWorkspaceId(owner);
  });

  afterAll(() => testApp?.app.close());

  it('reports a duplicate group name as a conflict', async () => {
    await createGroup('Backend').expect(201);
    await createGroup('Backend').expect(409);

    const second = await createGroup('Frontend').expect(201);
    await testApp
      .call(
        'patch',
        `/workspaces/${workspaceId}/groups/${second.body.id}`,
        owner,
        { name: 'Backend' },
      )
      .expect(409);
  });

  it('returns group members after a rename', async () => {
    const group = await createGroup('Platform').expect(201);
    const groupPath = `/workspaces/${workspaceId}/groups/${group.body.id}`;
    await testApp
      .call('put', `${groupPath}/members/${owner.id}`, owner)
      .expect(204);

    const renamed = await testApp
      .call('patch', groupPath, owner, { name: 'Core platform' })
      .expect(200);

    expect(renamed.body).toMatchObject({
      name: 'Core platform',
      memberIds: [owner.id],
    });
  });

  it.each(['/workspaces', 'projects', 'groups'])(
    'rejects a blank name for %s',
    async (resource) => {
      const path = resource.startsWith('/')
        ? resource
        : `/workspaces/${workspaceId}/${resource}`;

      await testApp.call('post', path, owner, { name: '   ' }).expect(400);
    },
  );
});
