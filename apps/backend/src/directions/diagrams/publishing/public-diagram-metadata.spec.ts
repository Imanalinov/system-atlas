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
        fields: { provider: 'Acquirer' },
        internalComment: 'private',
      }),
    ).toEqual({
      kind: 'sticky',
      text: 'Public note',
      color: 'yellow',
      width: 240,
      fields: { provider: 'Acquirer' },
    });
  });

  it('keeps supported edge visuals but removes unknown and invalid values', () => {
    expect(
      toPublicEdgeMetadata({
        sourceHandle: 'right',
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
      markerEnd: 'arrowclosed',
      lineStyle: 'dashed',
      color: 'blue',
      waypoints: [{ x: 10, y: 20 }],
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
        internalComment: 'private',
      }),
    ).toEqual({
      kind: 'frame',
      parentId: 'parent-frame',
      color: 'violet',
      width: 720,
      height: 420,
    });
  });

  it('returns null when no public keys remain', () => {
    expect(toPublicNodeMetadata({ internal: true })).toBeNull();
    expect(toPublicEdgeMetadata({ internal: true })).toBeNull();
  });
});
