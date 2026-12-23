// Создаёт demo workspace: три роли, опубликованный payment flow, черновик и закрытый проект.
import * as bcrypt from 'bcrypt';
import type { Prisma, PrismaClient } from '../../../generated/prisma/client';
import {
  DiagramPublicationStatus,
  ProjectAccessMode,
  ProjectType,
  WorkspaceDefaultProjectAccess,
  WorkspaceRole,
} from '../../../generated/prisma/enums';
import { listDiagramTemplates } from '../../../src/directions/diagrams/patterns/data/diagram-templates';
import { LOCAL_ACCOUNT_PASSWORD } from '../local-database';

export const DEMO_OWNER_EMAIL = 'demo-owner@atlas.local';
export const DEMO_MEMBER_EMAIL = 'demo-member@atlas.local';
export const DEMO_VIEWER_EMAIL = 'demo-viewer@atlas.local';
// 43 символа base64url — тот же формат, что у настоящих публичных ссылок.
export const DEMO_PUBLIC_ID = 'demo-card-payment-flow-00000000000000000000';

// Стабильные UUIDv7: повторный запуск узнаёт уже созданные данные.
const demoId = (suffix: number) =>
  `019fb000-0000-7000-8000-${String(suffix).padStart(12, '0')}`;

const ids = {
  workspace: demoId(1),
  riskGroup: demoId(2),
  docsProject: demoId(10),
  riskProject: demoId(11),
  paymentDiagram: demoId(20),
  refundDiagram: demoId(21),
  riskDiagram: demoId(22),
};

const presetIds = {
  merchant: '0b000000-0000-7000-8000-000000000002',
  gateway: '0b000000-0000-7000-8000-000000000003',
  bank: '0b000000-0000-7000-8000-000000000004',
  webhook: '0b000000-0000-7000-8000-000000000006',
};

type DemoNode = {
  key: string;
  type: string;
  title: string;
  positionX: number;
  positionY: number;
  presetId?: string;
  description?: string;
  metadata?: Record<string, unknown>;
};

type DemoEdge = {
  key: string;
  source: string;
  target: string;
  label?: string;
  metadata?: Record<string, unknown>;
};

type DemoDiagram = {
  id: string;
  idOffset: number;
  projectId: string;
  name: string;
  nodes: DemoNode[];
  edges: DemoEdge[];
  createdAt: Date;
  publication?: Pick<
    Prisma.DiagramUncheckedCreateInput,
    'publicationStatus' | 'publicId' | 'publishedAt'
  >;
};

const flowStep = (
  flowOrder: number,
  flowTitle: string,
  metadata: Record<string, unknown> = {},
) => ({
  sourceHandle: 'right',
  targetHandle: 'left',
  markerStart: 'none',
  markerEnd: 'arrowclosed',
  flowOrder,
  flowTitle,
  ...metadata,
});

const refundNodes: DemoNode[] = [
  {
    key: 'merchant',
    presetId: presetIds.merchant,
    type: 'merchant-backend',
    title: 'Merchant backend',
    description: 'Requests the refund',
    positionX: 0,
    positionY: 0,
  },
  {
    key: 'gateway',
    presetId: presetIds.gateway,
    type: 'payment-gateway',
    title: 'Payment API',
    description: 'Checks the refundable amount',
    positionX: 440,
    positionY: 0,
  },
  {
    key: 'bank',
    presetId: presetIds.bank,
    type: 'bank-psp',
    title: 'Bank / card network',
    description: 'Returns the money',
    positionX: 880,
    positionY: 0,
  },
  {
    key: 'webhook',
    presetId: presetIds.webhook,
    type: 'webhook-endpoint',
    title: 'Webhook endpoint',
    description: 'Receives refund.succeeded',
    positionX: 440,
    positionY: 240,
  },
  {
    key: 'note',
    type: 'sticky',
    title: 'Open question',
    positionX: 880,
    positionY: 200,
    metadata: {
      kind: 'sticky',
      text: 'Open question: do we show partial refunds as separate steps?',
      color: 'yellow',
      width: 220,
      height: 120,
    },
  },
];

const refundEdges: DemoEdge[] = [
  {
    key: 'request',
    source: 'merchant',
    target: 'gateway',
    label: 'POST /refunds',
    metadata: flowStep(0, 'Request a refund'),
  },
  {
    key: 'send',
    source: 'gateway',
    target: 'bank',
    label: 'Refund',
    metadata: flowStep(1, 'Send the refund to the bank'),
  },
  {
    key: 'notify',
    source: 'gateway',
    target: 'webhook',
    label: 'refund.succeeded',
    metadata: flowStep(2, 'Notify the merchant', {
      sourceHandle: 'bottom',
      targetHandle: 'top',
    }),
  },
];

const riskNodes: DemoNode[] = [
  {
    key: 'gateway',
    presetId: presetIds.gateway,
    type: 'payment-gateway',
    title: 'Payment API',
    positionX: 0,
    positionY: 0,
  },
  {
    key: 'scoring',
    type: 'service',
    title: 'Risk scoring',
    description: 'Internal rules',
    positionX: 400,
    positionY: 0,
  },
];

const riskEdges: DemoEdge[] = [
  {
    key: 'score',
    source: 'gateway',
    target: 'scoring',
    label: 'Score payment',
    metadata: flowStep(0, 'Score the payment'),
  },
];

const buildDiagrams = (): DemoDiagram[] => {
  const template = listDiagramTemplates()[0];
  const now = new Date();
  // Проект открывается на самой новой схеме: основной пример создаём позже черновиков.
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  return [
    {
      id: ids.paymentDiagram,
      idOffset: 100,
      projectId: ids.docsProject,
      name: template.name,
      nodes: template.nodes,
      edges: template.edges,
      publication: {
        publicationStatus: DiagramPublicationStatus.PUBLISHED,
        publicId: DEMO_PUBLIC_ID,
        publishedAt: now,
      },
      createdAt: now,
    },
    {
      id: ids.refundDiagram,
      idOffset: 200,
      projectId: ids.docsProject,
      name: 'Refund flow (draft)',
      nodes: refundNodes,
      edges: refundEdges,
      createdAt: yesterday,
    },
    {
      id: ids.riskDiagram,
      idOffset: 300,
      projectId: ids.riskProject,
      name: 'Risk scoring',
      nodes: riskNodes,
      edges: riskEdges,
      createdAt: yesterday,
    },
  ];
};

// Варианты развилки ссылаются на связи по ключу шаблона: заменяем ключи на id созданных связей.
const withBranchIds = (
  metadata: Record<string, unknown> | undefined,
  edgeIds: Map<string, string>,
) => {
  if (!metadata || !Array.isArray(metadata.flowBranches)) return metadata;

  return {
    ...metadata,
    flowBranches: metadata.flowBranches.map(
      (branch: { targetEdgeId: string }) => ({
        ...branch,
        targetEdgeId: edgeIds.get(branch.targetEdgeId),
      }),
    ),
  };
};

const createDiagram = async (
  transaction: Prisma.TransactionClient,
  diagram: DemoDiagram,
) => {
  const nodeIds = new Map(
    diagram.nodes.map((node, index) => [
      node.key,
      demoId(diagram.idOffset + index),
    ]),
  );
  const edgeIds = new Map(
    diagram.edges.map((edge, index) => [
      edge.key,
      demoId(diagram.idOffset + 50 + index),
    ]),
  );

  await transaction.diagram.create({
    data: {
      id: diagram.id,
      projectId: diagram.projectId,
      name: diagram.name,
      createdAt: diagram.createdAt,
      updatedAt: diagram.createdAt,
      ...diagram.publication,
    },
  });
  await transaction.diagramNode.createMany({
    data: diagram.nodes.map(({ key, metadata, ...node }) => ({
      ...node,
      id: nodeIds.get(key),
      diagramId: diagram.id,
      metadata: metadata as Prisma.InputJsonObject | undefined,
    })),
  });
  await transaction.diagramEdge.createMany({
    data: diagram.edges.map((edge) => ({
      id: edgeIds.get(edge.key),
      diagramId: diagram.id,
      sourceNodeId: nodeIds.get(edge.source) as string,
      targetNodeId: nodeIds.get(edge.target) as string,
      label: edge.label,
      metadata: withBranchIds(edge.metadata, edgeIds) as
        Prisma.InputJsonObject | undefined,
    })),
  });
};

// Возвращает false, если demo уже создано: правки посетителя переживают перезапуск.
export const seedDemoWorkspace = async (prisma: PrismaClient) => {
  const existing = await prisma.workspace.findUnique({
    where: { id: ids.workspace },
    select: { id: true },
  });

  if (existing) return false;

  const passwordHash = await bcrypt.hash(LOCAL_ACCOUNT_PASSWORD, 12);

  await prisma.$transaction(
    async (transaction) => {
      const upsertUser = (email: string, name: string) =>
        transaction.user.upsert({
          where: { email },
          create: { email, name, passwordHash, isEmailVerified: true },
          update: { name, passwordHash, isEmailVerified: true },
          select: { id: true },
        });
      const owner = await upsertUser(DEMO_OWNER_EMAIL, 'Olivia Owner');
      const member = await upsertUser(DEMO_MEMBER_EMAIL, 'Max Member');
      const viewer = await upsertUser(DEMO_VIEWER_EMAIL, 'Vera Viewer');

      await transaction.workspace.create({
        data: {
          id: ids.workspace,
          name: 'Acme Payments',
          defaultProjectAccess: WorkspaceDefaultProjectAccess.ALL_MEMBERS,
          members: {
            create: [
              { userId: owner.id, role: WorkspaceRole.OWNER },
              { userId: member.id, role: WorkspaceRole.MEMBER },
              { userId: viewer.id, role: WorkspaceRole.VIEWER },
            ],
          },
        },
      });
      await transaction.workspaceGroup.create({
        data: {
          id: ids.riskGroup,
          workspaceId: ids.workspace,
          name: 'Risk team',
          members: {
            create: { workspaceId: ids.workspace, userId: member.id },
          },
        },
      });
      await transaction.project.createMany({
        data: [
          {
            id: ids.docsProject,
            workspaceId: ids.workspace,
            createdById: owner.id,
            type: ProjectType.DIAGRAM,
            name: 'Payment API docs',
            accessMode: ProjectAccessMode.INHERIT,
          },
          {
            id: ids.riskProject,
            workspaceId: ids.workspace,
            createdById: owner.id,
            type: ProjectType.DIAGRAM,
            name: 'Risk rules (restricted)',
            accessMode: ProjectAccessMode.RESTRICTED,
          },
        ],
      });
      await transaction.projectGroupAccess.create({
        data: { projectId: ids.riskProject, groupId: ids.riskGroup },
      });

      for (const diagram of buildDiagrams()) {
        await createDiagram(transaction, diagram);
      }
    },
    { timeout: 30_000 },
  );

  return true;
};
