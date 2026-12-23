// Проверяет сохранение, версию контента и права на диаграммы с настоящей PostgreSQL.
import { randomUUID } from 'node:crypto';
import { createTestApp, type TestApp, type TestUser } from './test-app';

const node = (id: string = randomUUID()) => ({
  id,
  type: 'service',
  title: 'Checkout',
  positionX: 0,
  positionY: 0,
});

describe('diagrams with PostgreSQL', () => {
  let testApp: TestApp;
  let owner: TestUser;
  let viewer: TestUser;
  let outsider: TestUser;
  let projectId: string;

  const createDiagram = async () => {
    const created = await testApp
      .call('post', `/projects/${projectId}/diagrams`, owner, { name: 'Flow' })
      .expect(201);
    return created.body as { id: string; updatedAt: string };
  };
  const save = (
    diagramId: string,
    expectedUpdatedAt: string,
    nodes = [node()],
    user = owner,
  ) =>
    testApp.call('put', `/diagrams/${diagramId}`, user, {
      expectedUpdatedAt,
      nodes,
      edges: [],
    });

  beforeAll(async () => {
    testApp = await createTestApp();
    owner = await testApp.registerUser('owner');
    viewer = await testApp.registerUser('viewer');
    outsider = await testApp.registerUser('outsider');
    const workspaceId = await testApp.getWorkspaceId(owner);
    await testApp.addMember(workspaceId, viewer, 'VIEWER');
    const project = await testApp
      .call('post', `/workspaces/${workspaceId}/projects`, owner, {
        name: 'Payments',
      })
      .expect(201);
    projectId = project.body.id;
    await testApp
      .call('patch', `/projects/${projectId}/access`, owner, {
        accessMode: 'ALL_MEMBERS',
      })
      .expect(200);
  });

  afterAll(() => testApp?.app.close());

  it('lets the author save after publishing and an anonymous view', async () => {
    const diagram = await createDiagram();
    const published = await testApp
      .call('post', `/diagrams/${diagram.id}/publication`, owner)
      .expect(201);
    await testApp
      .call('get', `/public/diagrams/${published.body.publicId}`)
      .expect(200);

    const saved = await save(diagram.id, diagram.updatedAt).expect(200);

    expect(saved.body.viewCount).toBe(1);
    expect(saved.body.nodes).toHaveLength(1);
  });

  it('rejects a save based on an outdated version', async () => {
    const diagram = await createDiagram();
    await save(diagram.id, diagram.updatedAt).expect(200);

    await save(diagram.id, diagram.updatedAt, []).expect(409);

    const current = await testApp
      .call('get', `/diagrams/${diagram.id}`, owner)
      .expect(200);
    expect(current.body.nodes).toHaveLength(1);
  });

  it('rejects a node id that belongs to another diagram and keeps the content', async () => {
    const source = await createDiagram();
    const target = await createDiagram();
    const shared = node();
    await save(source.id, source.updatedAt, [shared]).expect(200);
    const saved = await save(target.id, target.updatedAt).expect(200);

    await save(target.id, saved.body.updatedAt, [shared]).expect(400);

    const current = await testApp
      .call('get', `/diagrams/${target.id}`, owner)
      .expect(200);
    expect(current.body.nodes[0].id).toBe(saved.body.nodes[0].id);
  });

  it('separates read-only members from outsiders', async () => {
    const diagram = await createDiagram();

    await testApp.call('get', `/diagrams/${diagram.id}`, viewer).expect(200);
    await save(diagram.id, diagram.updatedAt, [], viewer).expect(403);
    await testApp.call('get', `/diagrams/${diagram.id}`, outsider).expect(404);
    await save(diagram.id, diagram.updatedAt, [], outsider).expect(404);
  });
});
