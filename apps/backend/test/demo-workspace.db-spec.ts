// Проверяет demo-данные: вход, публичную схему, закрытый проект и сохранность правок при перезапуске.
import {
  DEMO_MEMBER_EMAIL,
  DEMO_OWNER_EMAIL,
  DEMO_PUBLIC_ID,
  DEMO_VIEWER_EMAIL,
  seedDemoWorkspace,
} from '../prisma/local-data-migrations/20261224140000_demo_workspace/demo-workspace';
import { LOCAL_ACCOUNT_PASSWORD } from '../prisma/local-data-migrations/local-database';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, type TestApp, type TestUser } from './test-app';

describe('demo workspace with PostgreSQL', () => {
  let testApp: TestApp;

  const login = async (email: string): Promise<TestUser> => {
    const response = await testApp
      .call('post', '/auth/login', undefined, {
        email,
        password: LOCAL_ACCOUNT_PASSWORD,
      })
      .expect(201);
    return {
      id: response.body.user.id,
      email,
      token: response.body.accessToken,
    };
  };

  const projectNames = async (user: TestUser) => {
    const workspaceId = await testApp.getWorkspaceId(user);
    const projects = await testApp
      .call('get', `/workspaces/${workspaceId}/projects`, user)
      .expect(200);
    return projects.body.map((project: { name: string }) => project.name);
  };

  beforeAll(async () => {
    testApp = await createTestApp();
    await seedDemoWorkspace(testApp.app.get(PrismaService));
  });

  afterAll(() => testApp?.app.close());

  it('publishes the payment flow with working branches', async () => {
    const response = await testApp
      .call('get', `/public/diagrams/${DEMO_PUBLIC_ID}`)
      .expect(200);
    const edges: Array<{
      id: string;
      metadata?: { flowBranches?: Array<{ targetEdgeId: string }> };
    }> = response.body.edges;
    const edgeIds = edges.map((edge) => edge.id);
    const branches = edges.flatMap((edge) => edge.metadata?.flowBranches ?? []);

    expect(response.body.nodes).toHaveLength(6);
    expect(branches).toHaveLength(2);
    for (const branch of branches) {
      expect(edgeIds).toContain(branch.targetEdgeId);
    }
  });

  it('opens the docs project on the published payment flow', async () => {
    const owner = await login(DEMO_OWNER_EMAIL);
    const workspaceId = await testApp.getWorkspaceId(owner);
    const projects = await testApp
      .call('get', `/workspaces/${workspaceId}/projects`, owner)
      .expect(200);
    const docsProject = projects.body.find(
      (project: { name: string }) => project.name === 'Payment API docs',
    );
    const diagrams = await testApp
      .call('get', `/projects/${docsProject.id}/diagrams`, owner)
      .expect(200);

    expect(diagrams.body).toHaveLength(2);
    expect(diagrams.body[0]).toMatchObject({ name: 'Card payment flow' });
  });

  it('shows the restricted project to the risk team but not to the viewer', async () => {
    const restricted = 'Risk rules (restricted)';

    expect(await projectNames(await login(DEMO_OWNER_EMAIL))).toContain(
      restricted,
    );
    expect(await projectNames(await login(DEMO_MEMBER_EMAIL))).toContain(
      restricted,
    );
    expect(await projectNames(await login(DEMO_VIEWER_EMAIL))).toEqual([
      'Payment API docs',
    ]);
  });

  it('keeps existing data when the demo starts again', async () => {
    const prisma = testApp.app.get(PrismaService);
    const diagram = await prisma.diagram.findUniqueOrThrow({
      where: { publicId: DEMO_PUBLIC_ID },
    });
    await prisma.diagram.update({
      where: { id: diagram.id },
      data: { description: 'Edited by a visitor' },
    });

    await expect(seedDemoWorkspace(prisma)).resolves.toBe(false);

    await expect(
      prisma.diagram.findUnique({ where: { id: diagram.id } }),
    ).resolves.toMatchObject({ description: 'Edited by a visitor' });
  });
});
