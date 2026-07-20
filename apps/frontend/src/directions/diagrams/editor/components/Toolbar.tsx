// Подмодуль diagrams: Плавающий тулбар редактора-доски: переключение инструментов, FigJam-стиль (#18).

import { Frame, Hand, MousePointer2, StickyNote, Type } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import type { EditorTool } from '@/directions/diagrams/core/model/editor';

type ToolDef = {
  tool: EditorTool;
  icon: typeof MousePointer2;
  labelKey:
    | 'editor.toolSelect'
    | 'editor.toolHand'
    | 'editor.toolText'
    | 'editor.toolSticky'
    | 'editor.toolFrame';
  shortcut: string;
};

// Активны select/hand/text/sticky; connector остаётся handle-based без отдельного режима.
const TOOLS: ToolDef[] = [
  {
    tool: 'select',
    icon: MousePointer2,
    labelKey: 'editor.toolSelect',
    shortcut: 'V',
  },
  { tool: 'hand', icon: Hand, labelKey: 'editor.toolHand', shortcut: 'H' },
  { tool: 'text', icon: Type, labelKey: 'editor.toolText', shortcut: 'T' },
  {
    tool: 'sticky',
    icon: StickyNote,
    labelKey: 'editor.toolSticky',
    shortcut: 'S',
  },
  {
    tool: 'frame',
    icon: Frame,
    labelKey: 'editor.toolFrame',
    shortcut: 'F',
  },
];

type ToolbarProps = {
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
};

export function Toolbar({ tool, onToolChange }: ToolbarProps) {
  const { t } = useTranslation('diagrams');

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center">
      <div className="bg-background/95 pointer-events-auto flex items-center gap-1 rounded-xl border p-1 shadow-lg backdrop-blur">
        {TOOLS.map(({ tool: value, icon: Icon, labelKey, shortcut }) => {
          const active = tool === value;
          const label = t(labelKey);

          return (
            <button
              key={value}
              type="button"
              onClick={() => onToolChange(value)}
              aria-label={`${label} (${shortcut})`}
              aria-pressed={active}
              title={`${label} (${shortcut})`}
              className={cn(
                'flex size-9 items-center justify-center rounded-lg transition-colors',
                active
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent/50',
              )}
            >
              <Icon className="size-4" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
