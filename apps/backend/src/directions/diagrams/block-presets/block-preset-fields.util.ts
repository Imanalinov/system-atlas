// Собирает поля пресета для сохранения из данных запроса.
import { BlockFieldType } from '../../../../generated/prisma/enums';
import { buildUniqueKey } from './block-preset-key.util';
import { BlockPresetFieldInput } from './block-presets.repository';
import { BlockPresetFieldDto } from './dto/block-preset-field.dto';

// Нормализует поля из DTO: проставляет уникальные key, порядок и фильтрует options не-SELECT полей.
export function buildPresetFields(
  fields?: BlockPresetFieldDto[],
): BlockPresetFieldInput[] {
  if (!fields) {
    return [];
  }

  const usedKeys: string[] = [];

  return fields.map((field, index) => {
    const key = buildUniqueKey(field.label, usedKeys);
    usedKeys.push(key);

    const type = field.type ?? BlockFieldType.TEXT;

    return {
      key,
      label: field.label.trim(),
      icon: field.icon?.trim() || null,
      type,
      options:
        type === BlockFieldType.SELECT ? (field.options ?? []) : undefined,
      order: index,
    };
  });
}
