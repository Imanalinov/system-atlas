// Поднимает приложение с production-настройкой HTTP и даёт короткий клиент для сценариев.
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import * as request from 'supertest';
import { WorkspaceRole } from '../generated/prisma/enums';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

export type TestUser = {
  id: string;
  email: string;
  token: string;
};

export const TEST_PASSWORD = 'Atlas123!';

export async function createTestApp() {
  const testingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = testingModule.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: false,
  });
  configureApp(app);
  await app.init();

  const prisma = app.get(PrismaService);
  let requestNumber = 0;

  const call = (
    method: Method,
    path: string,
    user?: TestUser,
    body?: object,
  ) => {
    requestNumber += 1;
    const pending = request(app.getHttpServer())
      [method](`/api/v1${path}`)
      .set(
        'X-Forwarded-For',
        `10.0.${requestNumber >> 8}.${requestNumber & 255}`,
      );
    if (user) pending.set('Authorization', `Bearer ${user.token}`);
    return pending.send(body);
  };

  // Проходит настоящую регистрацию: вместе с пользователем создаётся его workspace.
  const registerUser = async (name: string): Promise<TestUser> => {
    const email = `${name}-${randomUUID()}@atlas.test`;
    const registered = await call('post', '/auth/register', undefined, {
      email,
      name,
      password: TEST_PASSWORD,
      confirmPassword: TEST_PASSWORD,
    }).expect(202);
    const confirmed = await call('post', '/auth/confirm-email', undefined, {
      email,
      code: registered.body.verificationCode.code,
    }).expect(201);

    return {
      id: confirmed.body.user.id,
      email,
      token: confirmed.body.accessToken,
    };
  };

  const getWorkspaceId = async (user: TestUser): Promise<string> => {
    const workspaces = await call('get', '/workspaces', user).expect(200);
    return workspaces.body[0].id;
  };

  const addMember = (
    workspaceId: string,
    user: TestUser,
    role: WorkspaceRole,
  ) =>
    prisma.workspaceMember.create({
      data: { workspaceId, userId: user.id, role },
    });

  return {
    app,
    call,
    registerUser,
    getWorkspaceId,
    addMember,
  };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;
