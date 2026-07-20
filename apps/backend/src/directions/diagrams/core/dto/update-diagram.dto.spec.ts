// Подмодуль diagrams: Проверяет HTTP-границы количества nodes и edges в полном сохранении диаграммы.
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  DIAGRAM_MAX_EDGES,
  DIAGRAM_MAX_NODES,
} from '../diagram-limits.constants';
import { UpdateDiagramDto } from './update-diagram.dto';

const NODE_ID = '018f0000-0000-7000-8000-00000000000a';
const EDGE_ID = '018f0000-0000-7000-8000-0000000000e1';

const basePayload = {
  expectedUpdatedAt: '2026-07-12T12:00:00.000Z',
  nodes: [],
  edges: [],
};

const validNode = {
  id: NODE_ID,
  type: 'service',
  title: 'API',
  positionX: 0,
  positionY: 0,
};

const validEdge = {
  id: EDGE_ID,
  sourceNodeId: NODE_ID,
  targetNodeId: NODE_ID,
};

const validatePayload = (payload: Record<string, unknown>) =>
  validate(plainToInstance(UpdateDiagramDto, payload));

describe('UpdateDiagramDto limits', () => {
  it('rejects more than 500 nodes', async () => {
    const errors = await validatePayload({
      ...basePayload,
      nodes: Array.from({ length: DIAGRAM_MAX_NODES + 1 }, () => validNode),
    });

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'nodes',
          constraints: expect.objectContaining({
            arrayMaxSize: expect.any(String),
          }),
        }),
      ]),
    );
  });

  it('rejects more than 1000 edges', async () => {
    const errors = await validatePayload({
      ...basePayload,
      nodes: [validNode],
      edges: Array.from({ length: DIAGRAM_MAX_EDGES + 1 }, () => validEdge),
    });

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'edges',
          constraints: expect.objectContaining({
            arrayMaxSize: expect.any(String),
          }),
        }),
      ]),
    );
  });
});
