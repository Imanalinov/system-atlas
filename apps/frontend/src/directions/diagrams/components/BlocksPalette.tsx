// Отвечает за палитру блоков редактора: поиск, группировка по сегментам,
// избранное (optimistic-тогл через кэш TanStack Query) и добавление блока на доску.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LayoutTemplate, Search, Sparkles, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { addBlockPresetFavorite, removeBlockPresetFavorite } from '../api/blockPresets';
import { diagramsKeys } from '../api/queryKeys';
import { resolveBlockIcon } from '../presets/icons';
import type { BlockPreset, BlockPresetCategory } from '../types/presets';
import type { DiagramPattern } from '../types/patterns';

type BlocksPaletteProps = {
  workspaceId?: string;
  presets: BlockPreset[];
  categories: BlockPresetCategory[];
  loaded: boolean;
  loadError: string;
  patterns: DiagramPattern[];
  patternsLoaded: boolean;
  patternsError: string;
  onRetryPatterns: () => void;
  onAddBlock: (preset: BlockPreset) => void;
  onAddPattern: (pattern: DiagramPattern) => void;
  onRetryPresets: () => void;
  onError: (message: string) => void;
  showOnboardingHint?: boolean;
  onDismissOnboardingHint?: () => void;
};

export function BlocksPalette({
  workspaceId,
  presets,
  categories,
  loaded,
  loadError,
  patterns,
  patternsLoaded,
  patternsError,
  onRetryPatterns,
  onAddBlock,
  onAddPattern,
  onRetryPresets,
  onError,
  showOnboardingHint = false,
  onDismissOnboardingHint,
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
        queryClient.setQueryData(diagramsKeys.blockPresets(workspaceId), context.previous);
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

    const uncategorized = presets.filter((preset) => !preset.categoryId && matches(preset));
    if (uncategorized.length > 0) {
      groups.push({ id: 'other', name: t('editor.other'), presets: uncategorized });
    }

    const result = groups.filter((group) => group.presets.length > 0);

    // Избранное — отдельная группа сверху (пресет может дублироваться в своём сегменте).
    const favorites = presets.filter((preset) => preset.isFavorite && matches(preset));
    return favorites.length > 0
      ? [{ id: 'favorites', name: t('editor.favorites'), presets: favorites }, ...result]
      : result;
  }, [categories, presets, search, t]);

  const visiblePatterns = useMemo(() => {
    const query = search.trim().toLowerCase();
    return patterns.filter(
      (pattern) =>
        !query ||
        pattern.name.toLowerCase().includes(query) ||
        pattern.description.toLowerCase().includes(query),
    );
  }, [patterns, search]);

  return (
    <>
      <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
        {t('editor.blocks')}
      </p>
      {showOnboardingHint ? (
        <div className="border-primary/30 bg-primary/5 relative grid gap-1 rounded-lg border p-3 pr-8">
          <Sparkles className="text-primary size-4" />
          <strong className="text-sm font-medium">{t('editor.onboardingTitle')}</strong>
          <p className="text-muted-foreground text-xs leading-relaxed">
            {t('editor.onboardingDescription')}
          </p>
          <button
            type="button"
            onClick={onDismissOnboardingHint}
            className="text-muted-foreground hover:text-foreground absolute top-2 right-2 rounded p-1"
            aria-label={t('editor.dismissOnboarding')}
            title={t('editor.dismissOnboarding')}
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}
      {(patterns.length > 0 || presets.length > 0) && !loadError ? (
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

      {!patternsLoaded ? (
        <p className="text-muted-foreground px-1 text-xs">{t('editor.loadingPatterns')}</p>
      ) : patternsError ? (
        <div className="grid gap-2 rounded-md border p-2">
          <p className="text-destructive text-xs">{patternsError}</p>
          <Button type="button" variant="outline" size="sm" onClick={onRetryPatterns}>
            {t('editor.retryLoading')}
          </Button>
        </div>
      ) : visiblePatterns.length > 0 ? (
        <div className="grid gap-1.5">
          <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
            {t('editor.patterns')}
          </p>
          {visiblePatterns.map((pattern) => (
            <button
              key={pattern.key}
              type="button"
              onClick={() => onAddPattern(pattern)}
              className="hover:border-primary hover:bg-primary/5 focus-visible:ring-ring overflow-hidden rounded-lg border text-left transition-colors outline-none focus-visible:ring-2"
            >
              <span className="bg-muted/40 relative flex h-20 items-center justify-center border-b">
                <svg viewBox="0 0 180 58" className="h-14 w-full" aria-hidden="true">
                  <path d="M26 29H63M83 29H120M140 29V12M140 29V46" className="stroke-muted-foreground/50" fill="none" />
                  <rect x="6" y="20" width="20" height="18" rx="4" className="fill-primary/20 stroke-primary" />
                  <rect x="63" y="20" width="20" height="18" rx="4" className="fill-primary/20 stroke-primary" />
                  <rect x="120" y="20" width="20" height="18" rx="4" className="fill-primary/20 stroke-primary" />
                  <rect x="140" y="3" width="20" height="18" rx="4" className="fill-violet-500/20 stroke-violet-500" />
                  <rect x="140" y="37" width="20" height="18" rx="4" className="fill-amber-500/20 stroke-amber-500" />
                </svg>
                <span className="bg-background/85 text-muted-foreground absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px]">
                  <LayoutTemplate className="size-3" />v{pattern.version}
                </span>
              </span>
              <span className="grid gap-0.5 p-2.5">
                <strong className="text-sm font-medium">{pattern.name}</strong>
                <span className="text-muted-foreground line-clamp-2 text-xs">
                  {pattern.description}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {!loaded ? (
        <p className="text-muted-foreground px-1 text-xs">{t('editor.loadingBlocks')}</p>
      ) : loadError ? (
        <div className="grid gap-2 rounded-md border p-2">
          <p className="text-destructive text-xs">{loadError}</p>
          <Button type="button" variant="outline" size="sm" onClick={onRetryPresets}>
            {t('editor.retryLoading')}
          </Button>
        </div>
      ) : presets.length === 0 ? (
        <p className="text-muted-foreground px-1 text-xs">{t('editor.noBlocks')}</p>
      ) : paletteGroups.length === 0 ? (
        <p className="text-muted-foreground px-1 text-xs">{t('editor.noMatches')}</p>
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
                    favoriteMutation.mutate({ preset, next: !preset.isFavorite })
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
