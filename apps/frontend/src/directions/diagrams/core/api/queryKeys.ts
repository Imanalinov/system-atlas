// Подмодуль diagrams: Отвечает за ключи TanStack Query, используемые редактором diagrams (единая точка инвалидации).

export const diagramsKeys = {
  patterns: ['diagrams', 'patterns'] as const,
  // Полный контент диаграммы для редактора (кэш выключен — канон живёт в editorStore).
  detail: (diagramId: string) => ['diagrams', 'detail', diagramId] as const,
  // Список диаграмм проекта для панели Diagrams.
  list: (projectId: string) => ['diagrams', 'list', projectId] as const,
  // Метаданные доступа: проект и workspace (роль пользователя).
  project: (projectId: string) => ['core', 'projects', projectId] as const,
  workspace: (workspaceId: string) =>
    ['core', 'workspaces', workspaceId] as const,
  // Пресеты блоков и их сегменты для палитры.
  blockPresets: (workspaceId: string) =>
    ['diagrams', 'block-presets', workspaceId] as const,
  blockPresetCategories: (workspaceId: string) =>
    ['diagrams', 'block-preset-categories', workspaceId] as const,
};
