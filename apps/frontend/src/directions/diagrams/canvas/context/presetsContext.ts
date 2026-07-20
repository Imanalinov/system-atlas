// Подмодуль diagrams: Отвечает за контекст пресетов блоков: даёт нодам canvas доступ к пресету по presetId (live-reference).

import { createContext, useContext } from 'react';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';

const PresetsContext = createContext<Map<string, BlockPreset>>(new Map());

export const PresetsProvider = PresetsContext.Provider;

export const usePresetsMap = () => useContext(PresetsContext);

export const usePreset = (presetId?: string): BlockPreset | undefined => {
  const presets = usePresetsMap();
  return presetId ? presets.get(presetId) : undefined;
};
