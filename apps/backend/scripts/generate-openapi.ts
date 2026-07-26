// Генерирует детерминированный OpenAPI JSON без HTTP listener и подключения к PostgreSQL.

import 'reflect-metadata';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApiPrefix, createOpenApiDocument } from '../src/openapi';

const outputPath = resolve(__dirname, '../openapi/openapi.json');
const checkOnly = process.argv.includes('--check');

const readExisting = async () => {
  try {
    return await readFile(outputPath, 'utf8');
  } catch {
    return null;
  }
};

async function generateOpenApi() {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL ??=
    'postgresql://postgres:postgres@localhost:5432/system_atlas_contract';
  process.env.JWT_SECRET ??=
    'contract-generation-secret-at-least-16-characters';
  process.env.EMAIL_DELIVERY_MODE = 'disabled';

  const { AppModule } = await import('../src/app.module');
  const testingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(PrismaService)
    .useValue({})
    .compile();
  const app = testingModule.createNestApplication({ logger: false });

  try {
    configureApiPrefix(app);
    await app.init();

    const serialized = `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`;
    const existing = await readExisting();

    if (checkOnly) {
      if (existing !== serialized) {
        throw new Error(
          'OpenAPI contract is stale. Run "pnpm contracts:generate".',
        );
      }
      return;
    }

    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, serialized, 'utf8');
  } finally {
    await app.close();
  }
}

void generateOpenApi().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
