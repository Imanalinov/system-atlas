// Проверяет бизнес-операции пресетов блоков и проверку доступа через workspace.
import { NotFoundException } from '@nestjs/common';
import {
  BlockFieldType,
  WorkspaceRole,
} from '../../../../generated/prisma/enums';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { BlockPresetsRepository } from './block-presets.repository';
import { BlockPresetsService } from './block-presets.service';

describe('BlockPresetsService', () => {
  let service: BlockPresetsService;
  let repository: jest.Mocked<
    Pick<
      BlockPresetsRepository,
      | 'findManyForWorkspace'
      | 'findByIdForWorkspace'
      | 'listWorkspaceKeys'
      | 'create'
      | 'update'
      | 'delete'
    >
  >;
  let workspacesService: jest.Mocked<
    Pick<WorkspacesService, 'assertMembership' | 'assertAnyRole'>
  >;

  beforeEach(() => {
    repository = {
      findManyForWorkspace: jest.fn(),
      findByIdForWorkspace: jest.fn(),
      listWorkspaceKeys: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    workspacesService = {
      assertMembership: jest.fn(),
      assertAnyRole: jest.fn(),
    };

    service = new BlockPresetsService(
      repository as unknown as BlockPresetsRepository,
      workspacesService as unknown as WorkspacesService,
    );
  });

  it('lists presets after workspace membership check', async () => {
    const presets = [{ id: 'preset-id' }];
    repository.findManyForWorkspace.mockResolvedValue(presets as never);

    await expect(
      service.findManyForWorkspace('workspace-id', 'user-id'),
    ).resolves.toEqual(presets);

    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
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

    expect(workspacesService.assertAnyRole).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
      [WorkspaceRole.OWNER, WorkspaceRole.ADMIN, WorkspaceRole.MEMBER],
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

    expect(workspacesService.assertAnyRole).toHaveBeenCalled();
    expect(repository.delete).toHaveBeenCalledWith('preset-id');
  });
});
