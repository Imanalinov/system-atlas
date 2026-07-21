// Подмодуль diagrams: Отвечает за левую панель редактора: icon-rail, сворачивание aside и переключение секций.
// Содержимое секций приходит снаружи (composition), rail показывает только доступные.

import {
  Files,
  LayoutTemplate,
  Layers3,
  ListOrdered,
  PanelLeftClose,
  PanelLeftOpen,
  Shapes,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';

export type EditorPanel = 'diagrams' | 'layers' | 'patterns' | 'blocks' | 'flow';
type SelectEditorPanel = (panel: EditorPanel) => void;
type EditorPanelContent =
  | ReactNode
  | ((selectPanel: SelectEditorPanel) => ReactNode);

const ASIDE_PANEL_KEY = 'editor:aside:panel';
const ASIDE_COLLAPSED_KEY = 'editor:aside:collapsed';

const PANEL_ORDER: EditorPanel[] = [
  'diagrams',
  'layers',
  'patterns',
  'blocks',
  'flow',
];

const PANEL_ICONS = {
  diagrams: Files,
  layers: Layers3,
  patterns: LayoutTemplate,
  blocks: Shapes,
  flow: ListOrdered,
} as const;

// Читает сохранённую активную секцию rail-панели (между сессиями).
const readStoredPanel = (): EditorPanel => {
  const value = localStorage.getItem(ASIDE_PANEL_KEY);
  return value === 'layers' ||
    value === 'patterns' ||
    value === 'blocks' ||
    value === 'flow'
    ? value
    : 'diagrams';
};

const readStoredCollapsed = (): boolean =>
  localStorage.getItem(ASIDE_COLLAPSED_KEY) === '1';

type EditorAsideProps = {
  // Содержимое секций: отсутствие ключа — секция недоступна (иконка в rail не показывается).
  panels: Partial<Record<EditorPanel, EditorPanelContent>>;
  // Ненавязчивый onboarding может один раз раскрыть нужную секцию без изменения общего default.
  preferredPanel?: EditorPanel;
};

export function EditorAside({ panels, preferredPanel }: EditorAsideProps) {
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
  }, [preferredPanel]);

  const available = PANEL_ORDER.filter((panel) => panels[panel]);
  if (available.length === 0) {
    return null;
  }

  const effectivePanel = available.includes(activePanel)
    ? activePanel
    : available[0];
  const asideOpen = !collapsed;

  const panelLabel = (panel: EditorPanel) =>
    panel === 'diagrams'
      ? t('editor.diagrams')
      : panel === 'layers'
        ? t('editor.layers')
        : panel === 'patterns'
        ? t('editor.patterns')
        : panel === 'blocks'
          ? t('editor.blocks')
          : t('editor.flow');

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
        <aside className="flex w-56 shrink-0 flex-col gap-3 overflow-auto border-l p-3">
          {typeof activeContent === 'function'
            ? activeContent(selectPanel)
            : activeContent}
        </aside>
      ) : null}
    </div>
  );
}
