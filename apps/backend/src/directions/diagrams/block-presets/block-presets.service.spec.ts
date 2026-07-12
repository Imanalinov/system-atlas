// Проверяет бизнес-операции пресетов блоков и проверку доступа через workspace.
import { NotFoundException } from '@nestjs/common';
import { BlockFieldType } from '../../../../generated/prisma/enums';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { BlockPresetsRepository } from './block-presets.repository';
import { BlockPresetsService } from './block-presets.service';

describe('BlockPresetsService', () => {
  let service: BlockPresetsService;
  let repository: jest.Mocked<
    Pick<
      BlockPresetsRepository,
      | 'findManyForWorkspace'
      | 'findManyForWorkspaceWithFavorites'
      | 'findByIdForWorkspace'
      | 'findVisibleInWorkspace'
      | 'listWorkspaceKeys'
      | 'create'
      | 'update'
      | 'delete'
      | 'addFavorite'
      | 'removeFavorite'
      | 'findCategoriesForWorkspace'
    >
  >;
  let workspacesService: jest.Mocked<
    Pick<WorkspacesService, 'assertMembership' | 'assertAction'>
  >;

  beforeEach(() => {
    repository = {
      findManyForWorkspace: jest.fn(),
      findManyForWorkspaceWithFavorites: jest.fn(),
      findByIdForWorkspace: jest.fn(),
      findVisibleInWorkspace: jest.fn(),
      listWorkspaceKeys: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      addFavorite: jest.fn(),
      removeFavorite: jest.fn(),
      findCategoriesForWorkspace: jest.fn(),
    };
    workspacesService = {
      assertMembership: jest.fn(),
      assertAction: jest.fn(),
    };

    service = new BlockPresetsService(
      repository as unknown as BlockPresetsRepository,
      workspacesService as unknown as WorkspacesService,
    );
  });

  it('lists presets after workspace membership check', async () => {
    const presets = [{ id: 'preset-id' }];
    repository.findManyForWorkspaceWithFavorites.mockResolvedValue(
      presets as never,
    );

    await expect(
      service.findManyForWorkspace('workspace-id', 'user-id'),
    ).resolves.toEqual(presets);

    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
    expect(
      repository.findManyForWorkspaceWithFavorites,
    ).toHaveBeenCalledWith('workspace-id', 'user-id');
  });

  it('creates preset with generated unique key and normalized fields', async () => {
    repository.listWorkspaceKeys.mockResolvedValue(['payment-gateway']);
    repository.create.mockImplementation((input) => input as never);

    const result = (await service.create(
      'workspace-id',
      {
        name: ' Payment gateway ',
        icon: ' Server ',
        accent: ' indigo ',
        fields: [
          { label: 'Owner team' },
          { label: 'Region', type: BlockFieldType.SELECT, options: ['EU', 'US'] },
          { label: 'Region' },
        ],
      },
      'user-id',
    )) as never as {
      key: string;
      name: string;
      icon: string;
      accent?: string;
      fields: Array<{
        key: string;
        type: BlockFieldType;
        options?: string[];
        order: number;
        isRequired: boolean;
      }>;
    };

    expect(workspacesService.assertAction).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
      'editBlockPresets',
    );
    // Имя занято — ключ получает суффикс.
    expect(result.key).toBe('payment-gateway-2');
    expect(result.name).toBe('Payment gateway');
    expect(result.icon).toBe('Server');
    expect(result.accent).toBe('indigo');
    // Уникальные ключи полей + порядок + options только у SELECT.
    expect(result.fields.map((field) => field.key)).toEqual([
      'owner-team',
      'region',
      'region-2',
    ]);
    expect(result.fields[0].type).toBe(BlockFieldType.TEXT);
    expect(result.fields[0].options).toBeUndefined();
    expect(result.fields[1].options).toEqual(['EU', 'US']);
    expect(result.fields.map((field) => field.order)).toEqual([0, 1, 2]);
  });

  it('rejects updating a non-workspace (system) preset', async () => {
    repository.findByIdForWorkspace.mockResolvedValue(null);

    await expect(
      service.update('workspace-id', 'preset-id', { name: 'New' }, 'user-id'),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(repository.update).not.toHaveBeenCalled();
  });

  it('deletes a workspace preset after access check', async () => {
    repository.findByIdForWorkspace.mockResolvedValue({
      id: 'preset-id',
      workspaceId: 'workspace-id',
    } as never);

    await service.remove('workspace-id', 'preset-id', 'user-id');

    expect(workspacesService.assertAction).toHaveBeenCalled();
    expect(repository.delete).toHaveBeenCalledWith('preset-id');
  });

  it('favorites only a preset visible in the checked workspace', async () => {
    repository.findVisibleInWorkspace.mockResolvedValue({
      id: 'preset-id',
    } as never);

    await service.addFavorite('workspace-id', 'preset-id', 'user-id');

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
    await service.removeFavorite('workspace-id', 'preset-id', 'user-id');

    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
    expect(repository.removeFavorite).toHaveBeenCalledWith(
      'user-id',
      'preset-id',
    );
  });

  it('checks workspace membership before listing categories', async () => {
    repository.findCategoriesForWorkspace.mockResolvedValue([] as never);

    await service.findCategoriesForWorkspace('workspace-id', 'user-id');

    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
  });

  describe('validateNodeFields', () => {
    const presetWithFields = {
      id: 'preset-id',
      fields: [
        {
          key: 'owner',
          label: 'Owner',
          type: BlockFieldType.TEXT,
          options: null,
          isRequired: true,
        },
        {
          key: 'region',
          label: 'Region',
          type: BlockFieldType.SELECT,
          options: ['EU', 'US'],
          isRequired: false,
        },
      ],
    };

    it('skips loading presets when no node references a preset', async () => {
      await service.validateNodeFields('workspace-id', [
        { presetId: null, fields: {} },
      ]);

      expect(repository.findManyForWorkspace).not.toHaveBeenCalled();
    });

    it('rejects an unknown preset reference', async () => {
      repository.findManyForWorkspace.mockResolvedValue([] as never);

      await expect(
        service.validateNodeFields('workspace-id', [
          { presetId: 'missing', fields: {} },
        ]),
      ).rejects.toThrow(/Unknown or inaccessible block preset/);
    });

    it('rejects when a required field is empty', async () => {
      repository.findManyForWorkspace.mockResolvedValue([presetWithFields] as never);

      await expect(
        service.validateNodeFields('workspace-id', [
          { presetId: 'preset-id', fields: { region: 'EU' } },
        ]),
      ).rejects.toThrow(/"Owner" is required/);
    });

    it('rejects a SELECT value outside options', async () => {
      repository.findManyForWorkspace.mockResolvedValue([presetWithFields] as never);

      await expect(
        service.validateNodeFields('workspace-id', [
          { presetId: 'preset-id', fields: { owner: 'Team', region: 'APAC' } },
        ]),
      ).rejects.toThrow(/"Region" must be one of/);
    });

    it('passes valid node field values', async () => {
      repository.findManyForWorkspace.mockResolvedValue([presetWithFields] as never);

      await expect(
        service.validateNodeFields('workspace-id', [
          { presetId: 'preset-id', fields: { owner: 'Team', region: 'US' } },
        ]),
      ).resolves.toBeUndefined();
    });
  });
});
