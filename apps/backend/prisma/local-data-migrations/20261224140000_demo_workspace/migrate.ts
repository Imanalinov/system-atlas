// Запускает подготовку demo workspace для docker-compose.demo.yml.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../generated/prisma/client';
import {
  LOCAL_ACCOUNT_PASSWORD,
  requireLocalDatabase,
} from '../local-database';
import { DEMO_OWNER_EMAIL, seedDemoWorkspace } from './demo-workspace';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: requireLocalDatabase('demo-workspace'),
  }),
});

seedDemoWorkspace(prisma)
  .then((created) => {
    console.info(
      created
        ? `Demo workspace is ready: ${DEMO_OWNER_EMAIL} / ${LOCAL_ACCOUNT_PASSWORD}`
        : 'Demo workspace already exists, your changes are kept.',
    );
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
