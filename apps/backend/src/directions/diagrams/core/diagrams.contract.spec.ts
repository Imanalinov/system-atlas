// Проверяет собранные HTTP-контракты create/open/card summaries без подключения к БД.

import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { PrismaService } from '../../../prisma/prisma.service';
import { configureApiPrefix } from '../../../openapi';
import { DiagramsService } from './diagrams.service';

const projectId = '018f0000-0000-7000-8000-000000000001';
const diagramId = '018f0000-0000-7000-8000-000000000002';
const userId = '018f0000-0000-7000-8000-000000000003';
const workspaceId = '018f0000-0000-7000-8000-000000000004';
const timestamp = '2026-07-26T00:00:00.000Z';

const diagramSummary = {
  id: diagramId,
  projectId,
  name: 'Auth flow',
  description: null,
  publicationStatus: 'DRAFT',
  publicId: null,
  publishedAt: null,
  previewImage: null,
  publicShowTitle: true,
  publicAllowPanZoom: true,
  viewCount: 0,
  lastViewedAt: null,
  createdAt: timestamp,
  updatedAt: timestamp,
};

describe('Diagrams HTTP contract', () => {
  let app: INestApplication;
  const diagramsService = {
    create: jest.fn(),
    findByIdForUser: jest.fn(),
    findProjectCardSummaries: jest.fn(),
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL ??=
      'postgresql://postgres:postgres@localhost:5432/system_atlas_contract';
    process.env.JWT_SECRET ??=
      'contract-integration-secret-at-least-16-characters';
    process.env.EMAIL_DELIVERY_MODE = 'disabled';

    const { AppModule } = await import('../../../app.module');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(DiagramsService)
      .useValue(diagramsService)
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest().user = { id: userId };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    configureApiPrefix(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a diagram through the assembled API route', async () => {
    diagramsService.create.mockResolvedValue(diagramSummary);

    await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/diagrams`)
      .send({ name: 'Auth flow' })
      .expect(201)
      .expect(diagramSummary);

    expect(diagramsService.create).toHaveBeenCalledWith(
      projectId,
      { name: 'Auth flow' },
      userId,
    );
  });

  it('opens a diagram through the assembled API route', async () => {
    const detail = {
      ...diagramSummary,
      layout: null,
      nodes: [],
      edges: [],
    };
    diagramsService.findByIdForUser.mockResolvedValue(detail);

    await request(app.getHttpServer())
      .get(`/api/v1/diagrams/${diagramId}`)
      .expect(200)
      .expect(detail);

    expect(diagramsService.findByIdForUser).toHaveBeenCalledWith(
      diagramId,
      userId,
    );
  });

  it('loads project card summaries through one workspace route', async () => {
    const summaries = [
      {
        projectId,
        previewImage: null,
        itemCount: 1,
      },
    ];
    diagramsService.findProjectCardSummaries.mockResolvedValue(summaries);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/diagram-project-card-summaries`)
      .expect(200)
      .expect(summaries);

    expect(diagramsService.findProjectCardSummaries).toHaveBeenCalledWith(
      workspaceId,
      userId,
    );
  });
});
