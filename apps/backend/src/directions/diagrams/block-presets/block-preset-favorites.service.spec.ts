// Проверяет избранные пресеты и доступ к ним через workspace.
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { BlockPresetFavoritesService } from './block-preset-favorites.service';
import { BlockPresetsRepository } from './block-presets.repository';

describe('BlockPresetFavoritesService', () => {
  let service: BlockPresetFavoritesService;
  let repository: jest.Mocked<
    Pick<
      BlockPresetsRepository,
      'findVisibleInWorkspace' | 'addFavorite' | 'removeFavorite'
    >
  >;
  let workspacesService: jest.Mocked<
    Pick<WorkspacesService, 'assertMembership'>
  >;

  beforeEach(() => {
    repository = {
      findVisibleInWorkspace: jest.fn(),
      addFavorite: jest.fn(),
      removeFavorite: jest.fn(),
    };
    workspacesService = {
      assertMembership: jest.fn(),
    };

    service = new BlockPresetFavoritesService(
      repository as unknown as BlockPresetsRepository,
      workspacesService as unknown as WorkspacesService,
    );
  });

  it('favorites only a preset visible in the checked workspace', async () => {
    repository.findVisibleInWorkspace.mockResolvedValue({
      id: 'preset-id',
    } as never);

    await service.add('workspace-id', 'preset-id', 'user-id');

    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
    expect(repository.findVisibleInWorkspace).toHaveBeenCalledWith(
      'preset-id',
      'workspace-id',
    );
    expect(repository.addFavorite).toHaveBeenCalledWith('user-id', 'preset-id');
  });

  it('checks workspace membership before removing a favorite', async () => {
    await service.remove('workspace-id', 'preset-id', 'user-id');

    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
    expect(repository.removeFavorite).toHaveBeenCalledWith(
      'user-id',
      'preset-id',
    );
  });
});
