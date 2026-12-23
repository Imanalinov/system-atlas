// Создаёт воспроизводимые локальные данные для ручной проверки ролей и project access.
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '../../../generated/prisma/client';
import {
  DiagramPublicationStatus,
  ProjectAccessMode,
  ProjectType,
  WorkspaceDefaultProjectAccess,
  WorkspaceRole,
} from '../../../generated/prisma/enums';

const LOCAL_MIGRATION_CONFIRMATION = 'access-fixtures';
const LOCAL_DATABASE_HOSTS = new Set(['127.0.0.1', 'localhost', 'postgres']);
const FIXTURE_PASSWORD = 'Atlas123!';

const ids = {
  mainWorkspace: '019f9b00-0000-7000-8000-000000000001',
  outsiderWorkspace: '019f9b00-0000-7000-8000-000000000002',
  architectureGroup: '019f9b00-0000-7000-8000-000000000003',
  allMembersProject: '019f9b00-0000-7000-8000-000000000010',
  inheritedProject: '019f9b00-0000-7000-8000-000000000011',
  groupProject: '019f9b00-0000-7000-8000-000000000012',
  directProject: '019f9b00-0000-7000-8000-000000000013',
  memberEmptyProject: '019f9b00-0000-7000-8000-000000000014',
  viewerEmptyProject: '019f9b00-0000-7000-8000-000000000015',
  outsiderProject: '019f9b00-0000-7000-8000-000000000016',
  sharedDraftDiagram: '019f9b00-0000-7000-8000-000000000020',
  sharedPublishedDiagram: '019f9b00-0000-7000-8000-000000000021',
  inheritedDiagram: '019f9b00-0000-7000-8000-000000000022',
  groupDiagram: '019f9b00-0000-7000-8000-000000000023',
  directDiagram: '019f9b00-0000-7000-8000-000000000024',
  outsiderDiagram: '019f9b00-0000-7000-8000-000000000025',
  publishedSourceNode: '019f9b00-0000-7000-8000-000000000030',
  publishedTargetNode: '019f9b00-0000-7000-8000-000000000031',
  publishedEdge: '019f9b00-0000-7000-8000-000000000032',
  publishedAcquirerNode: '019f9b00-0000-7000-8000-000000000033',
  publishedLedgerNode: '019f9b00-0000-7000-8000-000000000034',
  publishedAuthorizeEdge: '019f9b00-0000-7000-8000-000000000035',
  publishedLedgerEdge: '019f9b00-0000-7000-8000-000000000036',
} as const;

const fixtureUsers = [
  {
    key: 'owner',
    email: 'owner@atlas.local',
    name: 'Local Owner',
  },
  {
    key: 'admin',
    email: 'admin@atlas.local',
    name: 'Local Admin',
  },
  {
    key: 'member',
    email: 'member@atlas.local',
    name: 'Local Member',
  },
  {
    key: 'viewer',
    email: 'viewer@atlas.local',
    name: 'Local Viewer',
  },
  {
    key: 'outsider',
    email: 'outsider@atlas.local',
    name: 'Local Outsider',
  },
] as const;

type FixtureUserKey = (typeof fixtureUsers)[number]['key'];

const requireLocalDatabase = () => {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Local access fixtures require NODE_ENV=development.');
  }

  if (process.env.LOCAL_DATA_MIGRATION !== LOCAL_MIGRATION_CONFIRMATION) {
    throw new Error(
      `Set LOCAL_DATA_MIGRATION=${LOCAL_MIGRATION_CONFIRMATION} explicitly.`,
    );
  }

  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required.');
  }

  const databaseHost = new URL(databaseUrl).hostname;

  if (!LOCAL_DATABASE_HOSTS.has(databaseHost)) {
    throw new Error(
      `Refusing to seed non-local database host "${databaseHost}".`,
    );
  }

  return databaseUrl;
};

const databaseUrl = requireLocalDatabase();
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: databaseUrl,
  }),
});

const main = async () => {
  const passwordHash = await bcrypt.hash(FIXTURE_PASSWORD, 12);

  await prisma.$transaction(
    async (transaction) => {
      await transaction.workspace.deleteMany({
        where: {
          id: {
            in: [ids.mainWorkspace, ids.outsiderWorkspace],
          },
        },
      });

      const users = {} as Record<FixtureUserKey, { id: string }>;

      for (const fixtureUser of fixtureUsers) {
        users[fixtureUser.key] = await transaction.user.upsert({
          where: {
            email: fixtureUser.email,
          },
          create: {
            email: fixtureUser.email,
            name: fixtureUser.name,
            passwordHash,
            isEmailVerified: true,
          },
          update: {
            name: fixtureUser.name,
            passwordHash,
            isEmailVerified: true,
          },
          select: {
            id: true,
          },
        });
      }

      await transaction.workspace.create({
        data: {
          id: ids.mainWorkspace,
          name: 'Access Control Lab',
          defaultProjectAccess: WorkspaceDefaultProjectAccess.EXPLICIT,
          members: {
            create: [
              {
                userId: users.owner.id,
                role: WorkspaceRole.OWNER,
              },
              {
                userId: users.admin.id,
                role: WorkspaceRole.ADMIN,
              },
              {
                userId: users.member.id,
                role: WorkspaceRole.MEMBER,
              },
              {
                userId: users.viewer.id,
                role: WorkspaceRole.VIEWER,
              },
            ],
          },
        },
      });

      await transaction.workspace.create({
        data: {
          id: ids.outsiderWorkspace,
          name: 'Outsider Workspace',
          defaultProjectAccess: WorkspaceDefaultProjectAccess.ALL_MEMBERS,
          members: {
            create: {
              userId: users.outsider.id,
              role: WorkspaceRole.OWNER,
            },
          },
        },
      });

      await transaction.workspaceGroup.create({
        data: {
          id: ids.architectureGroup,
          workspaceId: ids.mainWorkspace,
          name: 'Architecture',
          members: {
            create: {
              workspaceId: ids.mainWorkspace,
              userId: users.member.id,
            },
          },
        },
      });

      await transaction.project.createMany({
        data: [
          {
            id: ids.allMembersProject,
            workspaceId: ids.mainWorkspace,
            createdById: users.owner.id,
            type: ProjectType.DIAGRAM,
            name: '01 · All members',
            description: 'Доступен всем участникам workspace.',
            accessMode: ProjectAccessMode.ALL_MEMBERS,
          },
          {
            id: ids.inheritedProject,
            workspaceId: ids.mainWorkspace,
            createdById: users.owner.id,
            type: ProjectType.DIAGRAM,
            name: '02 · Inherit explicit default',
            description:
              'При workspace default EXPLICIT доступен только OWNER и ADMIN.',
            accessMode: ProjectAccessMode.INHERIT,
          },
          {
            id: ids.groupProject,
            workspaceId: ids.mainWorkspace,
            createdById: users.owner.id,
            type: ProjectType.DIAGRAM,
            name: '03 · Restricted · Architecture group',
            description:
              'Доступен группе Architecture, в которой состоит MEMBER.',
            accessMode: ProjectAccessMode.RESTRICTED,
          },
          {
            id: ids.directProject,
            workspaceId: ids.mainWorkspace,
            createdById: users.owner.id,
            type: ProjectType.DIAGRAM,
            name: '04 · Restricted · Viewer direct grant',
            description: 'Прямой доступ выдан VIEWER.',
            accessMode: ProjectAccessMode.RESTRICTED,
          },
          {
            id: ids.memberEmptyProject,
            workspaceId: ids.mainWorkspace,
            createdById: users.owner.id,
            type: ProjectType.DIAGRAM,
            name: '05 · Empty · Member group grant',
            description:
              'MEMBER создаёт Untitled 1 при открытии пустого проекта.',
            accessMode: ProjectAccessMode.RESTRICTED,
          },
          {
            id: ids.viewerEmptyProject,
            workspaceId: ids.mainWorkspace,
            createdById: users.owner.id,
            type: ProjectType.DIAGRAM,
            name: '06 · Empty · Viewer direct grant',
            description:
              'VIEWER видит read-only empty state и не создаёт диаграмму.',
            accessMode: ProjectAccessMode.RESTRICTED,
          },
          {
            id: ids.outsiderProject,
            workspaceId: ids.outsiderWorkspace,
            createdById: users.outsider.id,
            type: ProjectType.DIAGRAM,
            name: 'Outsider private project',
            description:
              'Не должен раскрываться участникам Access Control Lab.',
            accessMode: ProjectAccessMode.INHERIT,
          },
        ],
      });

      await transaction.projectGroupAccess.createMany({
        data: [
          {
            projectId: ids.groupProject,
            groupId: ids.architectureGroup,
          },
          {
            projectId: ids.memberEmptyProject,
            groupId: ids.architectureGroup,
          },
        ],
      });

      await transaction.projectMemberAccess.createMany({
        data: [
          {
            projectId: ids.directProject,
            workspaceId: ids.mainWorkspace,
            userId: users.viewer.id,
          },
          {
            projectId: ids.viewerEmptyProject,
            workspaceId: ids.mainWorkspace,
            userId: users.viewer.id,
          },
        ],
      });

      await transaction.diagram.createMany({
        data: [
          {
            id: ids.sharedDraftDiagram,
            projectId: ids.allMembersProject,
            name: 'Private draft',
            description:
              'Приватная диаграмма для проверки authenticated access.',
          },
          {
            id: ids.sharedPublishedDiagram,
            projectId: ids.allMembersProject,
            name: 'Published payment flow',
            description: 'Опубликованная диаграмма для public viewer.',
            publicationStatus: DiagramPublicationStatus.PUBLISHED,
            // 43 символа base64url — тот же формат, что у настоящих публичных ссылок.
            publicId: 'local-fixture-published-payment-flow0000000',
            publishedAt: new Date('2026-07-25T12:00:00.000Z'),
          },
          {
            id: ids.inheritedDiagram,
            projectId: ids.inheritedProject,
            name: 'Owner and admin only',
          },
          {
            id: ids.groupDiagram,
            projectId: ids.groupProject,
            name: 'Architecture group diagram',
          },
          {
            id: ids.directDiagram,
            projectId: ids.directProject,
            name: 'Viewer direct grant diagram',
          },
          {
            id: ids.outsiderDiagram,
            projectId: ids.outsiderProject,
            name: 'Outsider diagram',
          },
        ],
      });

      await transaction.diagramNode.createMany({
        data: [
          {
            id: ids.publishedSourceNode,
            diagramId: ids.sharedPublishedDiagram,
            type: 'actor',
            title: 'Customer',
            positionX: 80,
            positionY: 120,
          },
          {
            id: ids.publishedTargetNode,
            diagramId: ids.sharedPublishedDiagram,
            type: 'service',
            title: 'Payment API',
            positionX: 420,
            positionY: 120,
          },
          {
            id: ids.publishedAcquirerNode,
            diagramId: ids.sharedPublishedDiagram,
            type: 'external',
            title: 'Acquirer',
            positionX: 760,
            positionY: 120,
          },
          {
            id: ids.publishedLedgerNode,
            diagramId: ids.sharedPublishedDiagram,
            type: 'database',
            title: 'Ledger',
            positionX: 1100,
            positionY: 120,
          },
        ],
      });

      await transaction.diagramEdge.createMany({
        data: [
          {
            id: ids.publishedEdge,
            diagramId: ids.sharedPublishedDiagram,
            sourceNodeId: ids.publishedSourceNode,
            targetNodeId: ids.publishedTargetNode,
            label: 'POST /payments',
            metadata: {
              markerEnd: 'arrowclosed',
              flowOrder: 0,
              flowTitle: 'Create payment',
              flowDescription:
                'Customer starts a payment through the public API.',
            },
          },
          {
            id: ids.publishedAuthorizeEdge,
            diagramId: ids.sharedPublishedDiagram,
            sourceNodeId: ids.publishedTargetNode,
            targetNodeId: ids.publishedAcquirerNode,
            label: 'Authorize',
            metadata: {
              markerEnd: 'arrowclosed',
              flowOrder: 1,
              flowTitle: 'Authorize transaction',
              flowDescription:
                'Payment API sends the authorization to the acquirer.',
            },
          },
          {
            id: ids.publishedLedgerEdge,
            diagramId: ids.sharedPublishedDiagram,
            sourceNodeId: ids.publishedAcquirerNode,
            targetNodeId: ids.publishedLedgerNode,
            label: 'Record result',
            metadata: {
              markerEnd: 'arrowclosed',
              flowOrder: 2,
              flowTitle: 'Record authorization',
              flowDescription:
                'The authorization result is recorded for reconciliation.',
            },
          },
        ],
      });
    },
    {
      timeout: 30_000,
    },
  );

  console.info('Local access fixtures migrated successfully.');
  console.info(`Accounts use password: ${FIXTURE_PASSWORD}`);
};

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
