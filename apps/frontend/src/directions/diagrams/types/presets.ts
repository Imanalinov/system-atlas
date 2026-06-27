// Отвечает за типы пресетов блоков и их кастомных полей (зеркало backend block-presets API).

export type BlockFieldType =
  | 'TEXT'
  | 'LONG_TEXT'
  | 'LINK'
  | 'NUMBER'
  | 'DATE'
  | 'BOOLEAN'
  | 'SELECT';

export type BlockPresetField = {
  id: string;
  key: string;
  label: string;
  icon?: string | null;
  type: BlockFieldType;
  options?: string[] | null;
  isRequired: boolean;
  order: number;
};

export type BlockPresetCategory = {
  id: string;
  // null — системная категория, доступная во всех workspace.
  workspaceId?: string | null;
  key: string;
  name: string;
  order: number;
  isSystem: boolean;
};

export type BlockPreset = {
  id: string;
  // null — системный пресет, доступный во всех workspace.
  workspaceId?: string | null;
  // Сегмент/категория пресета; null — без сегмента.
  categoryId?: string | null;
  key: string;
  name: string;
  icon: string;
  accent?: string | null;
  isSystem: boolean;
  // Помечен ли пресет избранным текущим пользователем (per-user).
  isFavorite: boolean;
  fields: BlockPresetField[];
};

// Тело поля во входящем запросе создания/обновления пресета.
export type BlockPresetFieldPayload = {
  label: string;
  type?: BlockFieldType;
  icon?: string;
  options?: string[];
  isRequired?: boolean;
};

export type CreateBlockPresetPayload = {
  name: string;
  icon: string;
  accent?: string;
  categoryId?: string;
  fields?: BlockPresetFieldPayload[];
};

export type UpdateBlockPresetPayload = {
  name?: string;
  icon?: string;
  accent?: string;
  // null — убрать из сегмента; undefined/отсутствие — не трогать.
  categoryId?: string | null;
  fields?: BlockPresetFieldPayload[];
};
