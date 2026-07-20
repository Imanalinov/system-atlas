// Подмодуль diagrams: Отвечает за отдельную палитру готовых паттернов диаграмм и их вставку на canvas.

import { LayoutTemplate, Search, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import type { DiagramPattern } from '@/directions/diagrams/patterns/model/types';

type PatternsPaletteProps = {
  patterns: DiagramPattern[];
  loaded: boolean;
  loadError: string;
  onRetry: () => void;
  onAddPattern: (pattern: DiagramPattern) => void;
  showOnboardingHint?: boolean;
  onDismissOnboardingHint?: () => void;
};

export function PatternsPalette({
  patterns,
  loaded,
  loadError,
  onRetry,
  onAddPattern,
  showOnboardingHint = false,
  onDismissOnboardingHint,
}: PatternsPaletteProps) {
  const { t } = useTranslation('diagrams');
  const [search, setSearch] = useState('');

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
        {t('editor.patterns')}
      </p>
      {showOnboardingHint ? (
        <div className="border-primary/30 bg-primary/5 relative grid gap-1 rounded-lg border p-3 pr-8">
          <Sparkles className="text-primary size-4" />
          <strong className="text-sm font-medium">
            {t('editor.onboardingTitle')}
          </strong>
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
      {patterns.length > 1 && !loadError ? (
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('editor.searchPatterns')}
            className="h-8 pl-8 text-sm"
          />
        </div>
      ) : null}
      {!loaded ? (
        <p className="text-muted-foreground px-1 text-xs">
          {t('editor.loadingPatterns')}
        </p>
      ) : loadError ? (
        <div className="grid gap-2 rounded-md border p-2">
          <p className="text-destructive text-xs">{loadError}</p>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {t('editor.retryLoading')}
          </Button>
        </div>
      ) : patterns.length === 0 ? (
        <p className="text-muted-foreground px-1 text-xs">
          {t('editor.noPatterns')}
        </p>
      ) : visiblePatterns.length === 0 ? (
        <p className="text-muted-foreground px-1 text-xs">
          {t('editor.noMatches')}
        </p>
      ) : (
        <div className="grid gap-1.5">
          {visiblePatterns.map((pattern) => (
            <button
              key={pattern.key}
              type="button"
              onClick={() => onAddPattern(pattern)}
              className="hover:border-primary hover:bg-primary/5 focus-visible:ring-ring overflow-hidden rounded-lg border text-left transition-colors outline-none focus-visible:ring-2"
            >
              <span className="bg-muted/40 relative flex h-20 items-center justify-center border-b">
                <svg
                  viewBox="0 0 180 58"
                  className="h-14 w-full"
                  aria-hidden="true"
                >
                  <path
                    d="M26 29H63M83 29H120M140 29V12M140 29V46"
                    className="stroke-muted-foreground/50"
                    fill="none"
                  />
                  <rect
                    x="6"
                    y="20"
                    width="20"
                    height="18"
                    rx="4"
                    className="fill-primary/20 stroke-primary"
                  />
                  <rect
                    x="63"
                    y="20"
                    width="20"
                    height="18"
                    rx="4"
                    className="fill-primary/20 stroke-primary"
                  />
                  <rect
                    x="120"
                    y="20"
                    width="20"
                    height="18"
                    rx="4"
                    className="fill-primary/20 stroke-primary"
                  />
                  <rect
                    x="140"
                    y="3"
                    width="20"
                    height="18"
                    rx="4"
                    className="fill-violet-500/20 stroke-violet-500"
                  />
                  <rect
                    x="140"
                    y="37"
                    width="20"
                    height="18"
                    rx="4"
                    className="fill-amber-500/20 stroke-amber-500"
                  />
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
      )}
    </>
  );
}
