// Проверяет workspace scope Prisma-запросов пресетов и категорий.
import { PrismaService } from '../../../prisma/prisma.service';
import { BlockPresetsRepository } from './block-presets.repository';

describe('BlockPresetsRepository access contracts', () => {
  const findFirst = jest.fn();
  const prisma = {
    blockPreset: { findFirst },
    blockPresetCategory: { findFirst },
  };
  const repository = new BlockPresetsRepository(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    findFirst.mockReset();
  });

  it('finds mutable presets only inside the supplied workspace', async () => {
    findFirst.mockResolvedValue(null);

    await repository.findByIdForWorkspace('preset-id', 'workspace-id');

    expect(prisma.blockPreset.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'preset-id', workspaceId: 'workspace-id' },
      }),
    );
  });

  it('allows only current-workspace or system presets for read access', async () => {
    findFirst.mockResolvedValue(null);

    await repository.findVisibleInWorkspace('preset-id', 'workspace-id');

    expect(prisma.blockPreset.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'preset-id',
        OR: [{ workspaceId: 'workspace-id' }, { workspaceId: null }],
      },
      select: { id: true },
    });
  });

  it('rejects categories outside the current workspace and system catalog', async () => {
    findFirst.mockResolvedValue(null);

    await repository.categoryExistsForWorkspace('category-id', 'workspace-id');

    expect(prisma.blockPresetCategory.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'category-id',
        OR: [{ workspaceId: 'workspace-id' }, { workspaceId: null }],
      },
      select: { id: true },
    });
  });
});
