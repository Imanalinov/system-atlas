// Проверяет значения полей блоков против схемы пресета.
import { BlockFieldType } from '../../../../generated/prisma/enums';
import { BlockPresetFieldsValidator } from './block-preset-fields.validator';
import { BlockPresetsRepository } from './block-presets.repository';

describe('BlockPresetFieldsValidator', () => {
  const repository = {
    findManyForWorkspace: jest.fn(),
  };
  const validator = new BlockPresetFieldsValidator(
    repository as unknown as BlockPresetsRepository,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const presetWithFields = {
    id: 'preset-id',
    fields: [
      {
        key: 'owner',
        label: 'Owner',
        type: BlockFieldType.TEXT,
        options: null,
      },
      {
        key: 'region',
        label: 'Region',
        type: BlockFieldType.SELECT,
        options: ['EU', 'US'],
      },
    ],
  };

  it('skips loading presets when no node references a preset', async () => {
    await validator.validateNodeFields('workspace-id', [
      { presetId: null, fields: {} },
    ]);

    expect(repository.findManyForWorkspace).not.toHaveBeenCalled();
  });

  it('rejects an unknown preset reference', async () => {
    repository.findManyForWorkspace.mockResolvedValue([] as never);

    await expect(
      validator.validateNodeFields('workspace-id', [
        { presetId: 'missing', fields: {} },
      ]),
    ).rejects.toThrow(/Unknown or inaccessible block preset/);
  });

  it('allows empty field values', async () => {
    repository.findManyForWorkspace.mockResolvedValue([
      presetWithFields,
    ] as never);

    await expect(
      validator.validateNodeFields('workspace-id', [
        { presetId: 'preset-id', fields: { region: 'EU' } },
      ]),
    ).resolves.toBeUndefined();
  });

  it('rejects a SELECT value outside options', async () => {
    repository.findManyForWorkspace.mockResolvedValue([
      presetWithFields,
    ] as never);

    await expect(
      validator.validateNodeFields('workspace-id', [
        { presetId: 'preset-id', fields: { owner: 'Team', region: 'APAC' } },
      ]),
    ).rejects.toThrow(/"Region" must be one of/);
  });

  it('passes valid node field values', async () => {
    repository.findManyForWorkspace.mockResolvedValue([
      presetWithFields,
    ] as never);

    await expect(
      validator.validateNodeFields('workspace-id', [
        { presetId: 'preset-id', fields: { owner: 'Team', region: 'US' } },
      ]),
    ).resolves.toBeUndefined();
  });
});
