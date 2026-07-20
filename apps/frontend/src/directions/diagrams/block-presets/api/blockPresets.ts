// Подмодуль diagrams: Отвечает за REST-запросы пресетов блоков workspace.

import { apiRequest } from '@/shared/api/http';
import type {
  BlockPreset,
  BlockPresetCategory,
  CreateBlockPresetPayload,
  UpdateBlockPresetPayload,
} from '@/directions/diagrams/block-presets/model/types';

export const getBlockPresets = (workspaceId: string) =>
  apiRequest<BlockPreset[]>(`/workspaces/${workspaceId}/block-presets`);

export const getBlockPresetCategories = (workspaceId: string) =>
  apiRequest<BlockPresetCategory[]>(
    `/workspaces/${workspaceId}/block-preset-categories`,
  );

export const createBlockPreset = (
  workspaceId: string,
  payload: CreateBlockPresetPayload,
) =>
  apiRequest<BlockPreset>(`/workspaces/${workspaceId}/block-presets`, {
    method: 'POST',
    body: payload,
  });

export const updateBlockPreset = (
  workspaceId: string,
  presetId: string,
  payload: UpdateBlockPresetPayload,
) =>
  apiRequest<BlockPreset>(
    `/workspaces/${workspaceId}/block-presets/${presetId}`,
    {
      method: 'PUT',
      body: payload,
    },
  );

export const deleteBlockPreset = (workspaceId: string, presetId: string) =>
  apiRequest<void>(`/workspaces/${workspaceId}/block-presets/${presetId}`, {
    method: 'DELETE',
  });

// Помечает пресет избранным для текущего пользователя.
export const addBlockPresetFavorite = (workspaceId: string, presetId: string) =>
  apiRequest<void>(
    `/workspaces/${workspaceId}/block-presets/${presetId}/favorite`,
    { method: 'PUT' },
  );

// Снимает пометку избранного.
export const removeBlockPresetFavorite = (
  workspaceId: string,
  presetId: string,
) =>
  apiRequest<void>(
    `/workspaces/${workspaceId}/block-presets/${presetId}/favorite`,
    { method: 'DELETE' },
  );
