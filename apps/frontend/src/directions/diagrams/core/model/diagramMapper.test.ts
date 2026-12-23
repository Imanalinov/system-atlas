// Проверяет сохранение и восстановление frame-контейнеров через metadata диаграммы.

import { describe, expect, it } from 'vitest';
import { fromDetail, fromPublicDetail, toUpdatePayload } from './diagramMapper';
import type { DiagramDetail, PublicDiagramDetail } from './editor';

const detail: DiagramDetail = {
  id: 'diagram',
  projectId: 'project',
  name: 'Payment flow',
  publicationStatus: 'DRAFT',
  publicId: null,
  publishedAt: null,
  previewImage: null,
  publicShowTitle: true,
  publicAllowPanZoom: true,
  viewCount: 0,
  lastViewedAt: null,
  createdAt: '2026-07-20T00:00:00.000Z',
  updatedAt: '2026-07-20T00:00:00.000Z',
  nodes: [
    {
      id: 'child',
      diagramId: 'diagram',
      type: 'service',
      title: 'Payment API',
      positionX: 40,
      positionY: 60,
      metadata: {
        parentId: 'frame',
        layerOrder: 4,
        hidden: true,
        locked: true,
      },
      createdAt: '2026-07-20T00:00:00.000Z',
      updatedAt: '2026-07-20T00:00:00.000Z',
    },
    {
      id: 'frame',
      diagramId: 'diagram',
      type: 'frame',
      title: 'Provider',
      positionX: 100,
      positionY: 120,
      metadata: {
        kind: 'frame',
        color: 'violet',
        width: 720,
        height: 420,
        layout: 'vertical',
        lanes: [
          { id: 'merchant', title: 'Merchant', ratio: 2 },
          { id: 'provider', title: 'Provider', ratio: 3 },
        ],
      },
      createdAt: '2026-07-20T00:00:00.000Z',
      updatedAt: '2026-07-20T00:00:00.000Z',
    },
  ],
  edges: [],
};

describe('diagramMapper frames', () => {
  it('loads the frame before its child and restores parentId', () => {
    const diagram = fromDetail(detail);

    expect(diagram.nodes[0]).toMatchObject({
      id: 'frame',
      type: 'frameNode',
      width: 720,
      height: 420,
      data: {
        title: 'Provider',
        color: 'violet',
        layout: 'vertical',
        lanes: [
          { id: 'merchant', title: 'Merchant', ratio: 0.4 },
          { id: 'provider', title: 'Provider', ratio: 0.6 },
        ],
      },
    });
    expect(diagram.nodes[1]).toMatchObject({
      id: 'child',
      parentId: 'frame',
      position: { x: 40, y: 60 },
      hidden: true,
      draggable: false,
      connectable: false,
      data: { layerOrder: 4, locked: true },
    });
  });

  it('writes frame data and child ownership back to metadata', () => {
    const diagram = fromDetail(detail);
    const payload = toUpdatePayload({
      ...diagram,
      updatedAt: detail.updatedAt,
    });

    expect(payload.nodes.find((node) => node.id === 'frame')?.metadata).toEqual(
      {
        kind: 'frame',
        color: 'violet',
        width: 720,
        height: 420,
        layout: 'vertical',
        lanes: [
          { id: 'merchant', title: 'Merchant', ratio: 0.4 },
          { id: 'provider', title: 'Provider', ratio: 0.6 },
        ],
      },
    );
    expect(payload.nodes.find((node) => node.id === 'child')?.metadata).toEqual(
      {
        parentId: 'frame',
        layerOrder: 4,
        hidden: true,
        locked: true,
      },
    );
  });
});

describe('diagramMapper flow branching', () => {
  it('round-trips a human-readable question and explicit branch targets', () => {
    const branchDetail: DiagramDetail = {
      ...detail,
      edges: [
        {
          id: 'create-payment',
          diagramId: 'diagram',
          sourceNodeId: 'child',
          targetNodeId: 'frame',
          label: 'POST /payments',
          metadata: {
            flowOrder: 1,
            flowTitle: 'Create payment',
            flowQuestion: 'Is 3DS required?',
            flowBranches: [
              {
                id: 'with-3ds',
                label: 'Yes, run 3DS',
                targetEdgeId: 'three-ds',
              },
              {
                id: 'without-3ds',
                label: 'No, continue',
                targetEdgeId: 'authorize',
              },
            ],
          },
          createdAt: detail.createdAt,
          updatedAt: detail.updatedAt,
        },
      ],
    };

    const diagram = fromDetail(branchDetail);
    expect(diagram.edges[0].data).toMatchObject({
      flowQuestion: 'Is 3DS required?',
      flowBranches: [
        {
          id: 'with-3ds',
          label: 'Yes, run 3DS',
          targetEdgeId: 'three-ds',
        },
        {
          id: 'without-3ds',
          label: 'No, continue',
          targetEdgeId: 'authorize',
        },
      ],
    });

    const payload = toUpdatePayload({
      ...diagram,
      updatedAt: detail.updatedAt,
    });
    expect(payload.edges[0].metadata).toMatchObject({
      flowOrder: 1,
      flowQuestion: 'Is 3DS required?',
      flowBranches: [
        {
          id: 'with-3ds',
          label: 'Yes, run 3DS',
          targetEdgeId: 'three-ds',
        },
        {
          id: 'without-3ds',
          label: 'No, continue',
          targetEdgeId: 'authorize',
        },
      ],
    });
  });
});

describe('diagramMapper drafts', () => {
  it('keeps an unfinished branch after saving and loading', () => {
    const flowBranches = [
      { id: 'yes', label: 'Yes', targetEdgeId: 'second' },
      { id: 'no', label: '', targetEdgeId: 'third' },
    ];
    const diagram = fromDetail({
      ...detail,
      edges: [
        {
          id: 'first',
          diagramId: 'diagram',
          sourceNodeId: 'child',
          targetNodeId: 'frame',
          metadata: { flowOrder: 1, flowQuestion: '', flowBranches },
          createdAt: detail.createdAt,
          updatedAt: detail.updatedAt,
        },
      ],
    });
    expect(diagram.edges[0].data?.flowBranches).toEqual(flowBranches);

    const payload = toUpdatePayload({
      ...diagram,
      updatedAt: detail.updatedAt,
    });
    expect(payload.edges[0].metadata).toMatchObject({ flowBranches });
  });

  it('never sends a blank diagram name or block title', () => {
    const diagram = fromDetail(detail);
    const payload = toUpdatePayload({
      ...diagram,
      title: '  ',
      nodes: diagram.nodes.map((node) =>
        node.type === 'diagramNode'
          ? { ...node, data: { ...node.data, title: ' ' } }
          : node,
      ),
      updatedAt: detail.updatedAt,
    });

    expect(payload.name).toBeUndefined();
    expect(payload.nodes.find((node) => node.id === 'child')?.title).toBe(
      'Block',
    );
  });
});

describe('diagramMapper public view', () => {
  it('keeps connections and preset fallbacks after frames are sorted first', () => {
    const publicDetail: PublicDiagramDetail = {
      name: 'Published flow',
      showTitle: false,
      allowPanZoom: false,
      nodes: [
        {
          id: 'block',
          type: 'service',
          title: 'Payment API',
          positionX: 40,
          positionY: 60,
          metadata: { parentId: 'frame' },
          presetIcon: 'server',
          presetAccent: 'blue',
        },
        {
          id: 'frame',
          type: 'frame',
          title: 'Provider',
          positionX: 0,
          positionY: 0,
          metadata: {
            kind: 'frame',
            width: 600,
            height: 360,
          },
        },
        {
          id: 'external',
          type: 'external',
          title: 'Bank',
          positionX: 720,
          positionY: 100,
          presetIcon: 'landmark',
          presetAccent: 'green',
        },
      ],
      edges: [
        {
          id: 'connection',
          sourceNodeId: 'block',
          targetNodeId: 'external',
          label: 'Authorize',
          metadata: {
            sourceHandle: 'right',
            targetHandle: 'left',
          },
        },
      ],
    };

    const diagram = fromPublicDetail(publicDetail);

    expect(diagram.edges).toHaveLength(1);
    expect(diagram).toMatchObject({
      publicShowTitle: false,
      publicAllowPanZoom: false,
    });
    expect(diagram.edges[0]).toMatchObject({
      id: 'connection',
      source: 'block',
      target: 'external',
      data: { label: 'Authorize' },
    });
    expect(
      diagram.nodes.find((node) => node.id === 'block')?.data,
    ).toMatchObject({
      presetIcon: 'server',
      presetAccent: 'blue',
    });
    expect(
      diagram.nodes.find((node) => node.id === 'external')?.data,
    ).toMatchObject({
      presetIcon: 'landmark',
      presetAccent: 'green',
    });
  });
});
