// Проверяет, что корневой backend подключает направления только через агрегирующие модули.

import { MODULE_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from './prisma/prisma.service';
import { DiagramsModule } from './directions/diagrams/diagrams.module';
import { BlockPresetsModule } from './directions/diagrams/block-presets/block-presets.module';
import { DiagramsService } from './directions/diagrams/core/diagrams.service';
import { SystemMapModule } from './directions/system-map/system-map.module';
import { SystemMapService } from './directions/system-map/system-map.service';

describe('AppModule composition', () => {
  let testingModule: TestingModule;
  let AppModule: typeof import('./app.module').AppModule;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeAll(async () => {
    process.env.DATABASE_URL ??=
      'postgresql://postgres:postgres@localhost:5432/system_atlas_test';
    process.env.JWT_SECRET ??= 'test-jwt-secret-at-least-16-characters';

    ({ AppModule } = await import('./app.module'));
    testingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    await testingModule.init();
  });

  afterAll(async () => {
    await testingModule.close();

    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }

    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it('boots the diagrams service through the aggregate module', () => {
    expect(testingModule.get(DiagramsService)).toBeInstanceOf(DiagramsService);
  });

  it('boots the second direction through its aggregate module', () => {
    expect(testingModule.get(SystemMapService)).toBeInstanceOf(
      SystemMapService,
    );
  });

  it('does not expose internal diagrams modules in the AppModule imports', () => {
    const imports = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      AppModule,
    ) as unknown[];

    expect(imports).toContain(DiagramsModule);
    expect(imports).toContain(SystemMapModule);
    expect(imports).not.toContain(BlockPresetsModule);
  });
});
