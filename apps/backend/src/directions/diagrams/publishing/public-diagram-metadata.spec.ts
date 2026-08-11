// Подмодуль diagrams: Проверяет вложенный allowlist metadata публичной диаграммы.
import {
  toPublicEdgeMetadata,
  toPublicNodeMetadata,
} from './public-diagram-metadata';

describe('public diagram metadata allowlist', () => {
  it('keeps supported node visuals and fields but removes unknown keys', () => {
    expect(
      toPublicNodeMetadata({
        kind: 'sticky',
        text: 'Public note',
        color: 'yellow',
        width: 240,
        layerOrder: 3,
        fields: { provider: 'Acquirer' },
        internalComment: 'private',
      }),
    ).toEqual({
      kind: 'sticky',
      text: 'Public note',
      color: 'yellow',
      width: 240,
      layerOrder: 3,
      fields: { provider: 'Acquirer' },
    });
  });

  it('keeps supported edge visuals but removes unknown and invalid values', () => {
    expect(
      toPublicEdgeMetadata({
        sourceHandle: 'right',
        layerOrder: 4,
        targetHandle: 'invalid',
        markerEnd: 'arrowclosed',
        lineStyle: 'dashed',
        color: 'blue',
        waypoints: [
          { x: 10, y: 20, internal: 'private' },
          { x: 'invalid', y: 30 },
        ],
        internalComment: 'private',
      }),
    ).toEqual({
      sourceHandle: 'right',
      layerOrder: 4,
      markerEnd: 'arrowclosed',
      lineStyle: 'dashed',
      color: 'blue',
      waypoints: [{ x: 10, y: 20 }],
    });
  });

  it('keeps public flow choices but removes nested unknown values', () => {
    expect(
      toPublicEdgeMetadata({
        flowOrder: 2,
        flowQuestion: 'Is 3DS required?',
        flowBranches: [
          {
            id: 'with-3ds',
            label: 'Yes, run 3DS',
            targetEdgeId: 'three-ds',
            expression: 'payload.requires3ds',
          },
          {
            id: 'without-3ds',
            label: 'No, continue',
            targetEdgeId: 'authorize',
          },
          { id: 'invalid' },
        ],
      }),
    ).toEqual({
      flowOrder: 2,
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

  it('keeps public frame visuals and child ownership', () => {
    expect(
      toPublicNodeMetadata({
        kind: 'frame',
        parentId: 'parent-frame',
        color: 'violet',
        width: 720,
        height: 420,
        layout: 'vertical',
        lanes: [
          { id: 'merchant', title: 'Merchant', ratio: 0.4 },
          { id: 'provider', title: 'Provider', ratio: 0.6 },
          { id: 'invalid', title: 'Invalid', ratio: -1 },
        ],
        internalComment: 'private',
      }),
    ).toEqual({
      kind: 'frame',
      parentId: 'parent-frame',
      color: 'violet',
      width: 720,
      height: 420,
      layout: 'vertical',
      lanes: [
        { id: 'merchant', title: 'Merchant', ratio: 0.4 },
        { id: 'provider', title: 'Provider', ratio: 0.6 },
      ],
    });
  });

  it('returns null when no public keys remain', () => {
    expect(toPublicNodeMetadata({ internal: true })).toBeNull();
    expect(toPublicEdgeMetadata({ internal: true })).toBeNull();
  });
});
