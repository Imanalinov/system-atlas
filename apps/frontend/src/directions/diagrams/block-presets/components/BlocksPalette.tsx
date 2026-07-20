// Подмодуль diagrams: Отвечает за палитру отдельных блоков редактора: переход к паттернам, поиск,
// группировку по сегментам, избранное и добавление блока на доску.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, LayoutTemplate, Plus, Search, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  addBlockPresetFavorite,
  removeBlockPresetFavorite,
} from '@/directions/diagrams/block-presets/api/blockPresets';
import { diagramsKeys } from '@/directions/diagrams/core/api/queryKeys';
import { resolveBlockIcon } from '@/directions/diagrams/block-presets/config/icons';
import type {
  BlockPreset,
  BlockPresetCategory,
} from '@/directions/diagrams/block-presets/model/types';

type BlocksPaletteProps = {
  workspaceId?: string;
  presets: BlockPreset[];
  categories: BlockPresetCategory[];
  loaded: boolean;
  loadError: string;
  onAddBlock: (preset: BlockPreset) => void;
  onCreateBlockPreset: () => void;
  onOpenPatterns: () => void;
  onRetryPresets: () => void;
  onError: (message: string) => void;
};

export function BlocksPalette({
  workspaceId,
  presets,
  categories,
  loaded,
  loadError,
  onAddBlock,
  onCreateBlockPreset,
  onOpenPatterns,
  onRetryPresets,
  onError,
}: BlocksPaletteProps) {
  const { t } = useTranslation('diagrams');
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  // Тогл «избранного» оптимистично правит кэш пресетов и откатывается при ошибке.
  const favoriteMutation = useMutation({
    mutationFn: ({ preset, next }: { preset: BlockPreset; next: boolean }) =>
      next
        ? addBlockPresetFavorite(workspaceId as string, preset.id)
        : removeBlockPresetFavorite(workspaceId as string, preset.id),
    onMutate: async ({ preset, next }) => {
      if (!workspaceId) return { previous: undefined };
      const key = diagramsKeys.blockPresets(workspaceId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<BlockPreset[]>(key);
      queryClient.setQueryData<BlockPreset[]>(key, (current) =>
        (current ?? []).map((item) =>
          item.id === preset.id ? { ...item, isFavorite: next } : item,
        ),
      );
      return { previous };
    },
    onError: (caught, _variables, context) => {
      if (workspaceId && context?.previous) {
        queryClient.setQueryData(
          diagramsKeys.blockPresets(workspaceId),
          context.previous,
        );
      }
      onError(getFriendlyErrorMessage(caught));
    },
  });

  // Палитра сгруппирована по сегментам (+ «Other» без сегмента), отфильтрована поиском по названию.
  const paletteGroups = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = (preset: BlockPreset) =>
      !query || preset.name.toLowerCase().includes(query);

    const groups = categories.map((category) => ({
      id: category.id,
      name: category.name,
      presets: presets.filter(
        (preset) => preset.categoryId === category.id && matches(preset),
      ),
    }));

    const uncategorized = presets.filter(
      (preset) => !preset.categoryId && matches(preset),
    );
    if (uncategorized.length > 0) {
      groups.push({
        id: 'other',
        name: t('editor.other'),
        presets: uncategorized,
      });
    }

    const result = groups.filter((group) => group.presets.length > 0);

    // Избранное — отдельная группа сверху (пресет может дублироваться в своём сегменте).
    const favorites = presets.filter(
      (preset) => preset.isFavorite && matches(preset),
    );
    return favorites.length > 0
      ? [
          { id: 'favorites', name: t('editor.favorites'), presets: favorites },
          ...result,
        ]
      : result;
  }, [categories, presets, search, t]);

  return (
    <>
      <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
        {t('editor.blocks')}
      </p>
      <button
        type="button"
        onClick={onOpenPatterns}
        className="border-primary/25 bg-primary/5 hover:border-primary/50 hover:bg-primary/10 group grid w-full grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-lg border p-2.5 text-left transition-colors"
      >
        <span className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-md">
          <LayoutTemplate className="size-4" />
        </span>
        <span className="grid min-w-0 gap-0.5">
          <strong className="text-sm font-medium">
            {t('editor.openPatterns')}
          </strong>
          <span className="text-muted-foreground text-xs leading-snug">
            {t('editor.openPatternsDescription')}
          </span>
        </span>
        <ArrowRight className="text-muted-foreground group-hover:text-primary size-4 transition-colors" />
      </button>
      {workspaceId ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full justify-start"
          onClick={onCreateBlockPreset}
        >
          <Plus />
          {t('presets.createCustomBlock')}
        </Button>
      ) : null}
      {presets.length > 0 && !loadError ? (
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('editor.searchBlocks')}
            className="h-8 pl-8 text-sm"
          />
        </div>
      ) : null}

      {!loaded ? (
        <p className="text-muted-foreground px-1 text-xs">
          {t('editor.loadingBlocks')}
        </p>
      ) : loadError ? (
        <div className="grid gap-2 rounded-md border p-2">
          <p className="text-destructive text-xs">{loadError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetryPresets}
          >
            {t('editor.retryLoading')}
          </Button>
        </div>
      ) : presets.length === 0 ? (
        <p className="text-muted-foreground px-1 text-xs">
          {t('editor.noBlocks')}
        </p>
      ) : paletteGroups.length === 0 ? (
        <p className="text-muted-foreground px-1 text-xs">
          {t('editor.noMatches')}
        </p>
      ) : null}

      {paletteGroups.map((group) => (
        <div key={group.id} className="grid gap-1.5">
          <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
            {group.name}
          </p>
          {group.presets.map((preset) => {
            const Icon = resolveBlockIcon(preset.icon);

            return (
              <div key={preset.id} className="group/preset relative">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start pr-8"
                  onClick={() => onAddBlock(preset)}
                >
                  <Icon />
                  <span className="truncate">{preset.name}</span>
                </Button>
                <button
                  type="button"
                  onClick={() =>
                    workspaceId &&
                    favoriteMutation.mutate({
                      preset,
                      next: !preset.isFavorite,
                    })
                  }
                  aria-label={
                    preset.isFavorite
                      ? t('editor.removeFavorite')
                      : t('editor.addFavorite')
                  }
                  title={
                    preset.isFavorite
                      ? t('editor.removeFavorite')
                      : t('editor.addFavorite')
                  }
                  className={cn(
                    'absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 transition-colors',
                    preset.isFavorite
                      ? 'text-amber-500'
                      : 'text-muted-foreground hover:text-foreground opacity-0 group-hover/preset:opacity-100',
                  )}
                >
                  <Star
                    className={cn(
                      'size-3.5',
                      preset.isFavorite && 'fill-current',
                    )}
                  />
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
