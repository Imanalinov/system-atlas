// Подмодуль diagrams: Отвечает за левую панель редактора: icon-rail, сворачивание aside и переключение секций.
// Содержимое секций приходит снаружи (composition), rail показывает только доступные.

import {
  Files,
  Layers3,
  ListOrdered,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';

export type EditorPanel = 'add' | 'diagrams' | 'layers' | 'steps';

const ASIDE_PANEL_KEY = 'editor:aside:panel';
const ASIDE_COLLAPSED_KEY = 'editor:aside:collapsed';

const PANEL_ORDER: EditorPanel[] = ['add', 'diagrams', 'layers', 'steps'];

const PANEL_ICONS = {
  add: Plus,
  diagrams: Files,
  layers: Layers3,
  steps: ListOrdered,
} as const;

// Читает сохранённую активную секцию rail-панели (между сессиями).
const readStoredPanel = (): EditorPanel => {
  const value = localStorage.getItem(ASIDE_PANEL_KEY);
  if (value === 'patterns' || value === 'blocks') {
    return 'add';
  }
  return value === 'add' || value === 'layers' || value === 'steps'
    ? value
    : 'diagrams';
};

const readStoredCollapsed = (): boolean =>
  localStorage.getItem(ASIDE_COLLAPSED_KEY) === '1';

type EditorAsideProps = {
  // Содержимое секций: отсутствие ключа — секция недоступна (иконка в rail не показывается).
  panels: Partial<Record<EditorPanel, ReactNode>>;
  // Ненавязчивый onboarding может один раз раскрыть нужную секцию без изменения общего default.
  preferredPanel?: EditorPanel;
  // Повторный запрос той же панели используется действиями на пустом canvas.
  preferredPanelRequest?: number;
};

export function EditorAside({
  panels,
  preferredPanel,
  preferredPanelRequest,
}: EditorAsideProps) {
  const { t } = useTranslation('diagrams');
  const [activePanel, setActivePanel] = useState<EditorPanel>(readStoredPanel);
  const [collapsed, setCollapsed] = useState<boolean>(readStoredCollapsed);

  // Сохраняем выбор секции и свёрнутость rail-панели между сессиями.
  useEffect(() => {
    localStorage.setItem(ASIDE_PANEL_KEY, activePanel);
  }, [activePanel]);

  useEffect(() => {
    localStorage.setItem(ASIDE_COLLAPSED_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  useEffect(() => {
    if (!preferredPanel) return;
    setActivePanel(preferredPanel);
    setCollapsed(false);
  }, [preferredPanel, preferredPanelRequest]);

  const available = PANEL_ORDER.filter((panel) => panels[panel]);
  if (available.length === 0) {
    return null;
  }

  const effectivePanel = available.includes(activePanel)
    ? activePanel
    : available[0];
  const asideOpen = !collapsed;

  const panelLabel = (panel: EditorPanel) =>
    panel === 'add'
      ? t('editor.add')
      : panel === 'diagrams'
        ? t('editor.diagrams')
        : panel === 'layers'
          ? t('editor.layers')
          : t('editor.steps');

  // Клик по иконке секции: переключает секцию и раскрывает свёрнутый aside.
  const selectPanel = (panel: EditorPanel) => {
    setActivePanel(panel);
    setCollapsed(false);
  };

  const activeContent = panels[effectivePanel];

  return (
    <div className="bg-sidebar flex shrink-0 border-r">
      {/* Узкий rail: переключение секции aside и его сворачивание. */}
      <div className="flex w-11 shrink-0 flex-col items-center gap-1 py-2">
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={
            asideOpen ? t('editor.collapsePanel') : t('editor.expandPanel')
          }
          title={
            asideOpen ? t('editor.collapsePanel') : t('editor.expandPanel')
          }
          className="text-muted-foreground hover:text-foreground hover:bg-accent/50 flex size-8 items-center justify-center rounded-md transition-colors"
        >
          {asideOpen ? (
            <PanelLeftClose className="size-4" />
          ) : (
            <PanelLeftOpen className="size-4" />
          )}
        </button>
        <div className="bg-border my-1 h-px w-5" />
        {available.map((panel) => {
          const Icon = PANEL_ICONS[panel];

          return (
            <button
              key={panel}
              type="button"
              onClick={() => selectPanel(panel)}
              aria-label={panelLabel(panel)}
              title={panelLabel(panel)}
              className={cn(
                'flex size-8 items-center justify-center rounded-md transition-colors',
                asideOpen && effectivePanel === panel
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent/50',
              )}
            >
              <Icon className="size-4" />
            </button>
          );
        })}
      </div>

      {asideOpen ? (
        <aside
          className={cn(
            'flex shrink-0 flex-col gap-3 overflow-auto border-l p-3',
            effectivePanel === 'steps' ? 'w-80' : 'w-56',
          )}
        >
          {activeContent}
        </aside>
      ) : null}
    </div>
  );
}
