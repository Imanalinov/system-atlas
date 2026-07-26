// Проверяет собранные HTTP-контракты второго направления без подключения к БД.

import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { ProjectType } from '../../../generated/prisma/enums';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { ProjectsService } from '../../core/projects/projects.service';
import { configureApiPrefix } from '../../openapi';
import { PrismaService } from '../../prisma/prisma.service';

const projectId = '018f0000-0000-7000-8000-000000000011';
const workspaceId = '018f0000-0000-7000-8000-000000000012';
const userId = '018f0000-0000-7000-8000-000000000013';

describe('System-map HTTP contract', () => {
  let app: INestApplication;
  const projectsService = {
    assertAccess: jest.fn(),
    findManyForWorkspace: jest.fn(),
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL ??=
      'postgresql://postgres:postgres@localhost:5432/system_atlas_contract';
    process.env.JWT_SECRET ??=
      'contract-integration-secret-at-least-16-characters';
    process.env.EMAIL_DELIVERY_MODE = 'disabled';

    const { AppModule } = await import('../../app.module');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(ProjectsService)
      .useValue(projectsService)
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest().user = { id: userId };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    configureApiPrefix(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens direction-owned project content through AppModule', async () => {
    projectsService.assertAccess.mockResolvedValue({
      id: projectId,
      name: 'Platform',
      description: null,
      type: ProjectType.SYSTEM_MAP,
    });

    await request(app.getHttpServer())
      .get(`/api/v1/system-map/projects/${projectId}`)
      .expect(200)
      .expect({
        projectId,
        name: 'Platform',
        description: null,
        status: 'ARCHITECTURE_PROBE',
      });

    expect(projectsService.assertAccess).toHaveBeenCalledWith(
      projectId,
      userId,
    );
  });

  it('loads direction-owned card summaries through AppModule', async () => {
    projectsService.findManyForWorkspace.mockResolvedValue([
      {
        id: projectId,
        type: ProjectType.SYSTEM_MAP,
      },
      {
        id: '018f0000-0000-7000-8000-000000000014',
        type: ProjectType.DIAGRAM,
      },
    ]);

    await request(app.getHttpServer())
      .get(
        `/api/v1/workspaces/${workspaceId}/system-map-project-card-summaries`,
      )
      .expect(200)
      .expect([{ projectId, itemCount: 0 }]);

    expect(projectsService.findManyForWorkspace).toHaveBeenCalledWith(
      workspaceId,
      userId,
    );
  });
});
