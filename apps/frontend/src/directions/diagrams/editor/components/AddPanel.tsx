// Подмодуль diagrams: Объединяет готовые шаблоны и отдельные блоки в единую точку добавления на canvas.

import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';

export type AddPanelTab = 'templates' | 'blocks';

type AddPanelProps = {
  templates: ReactNode;
  blocks: ReactNode;
  preferredTab?: AddPanelTab;
  preferredTabRequest?: number;
};

export function AddPanel({
  templates,
  blocks,
  preferredTab,
  preferredTabRequest,
}: AddPanelProps) {
  const { t } = useTranslation('diagrams');
  const [activeTab, setActiveTab] = useState<AddPanelTab>(
    preferredTab ?? 'templates',
  );

  useEffect(() => {
    if (preferredTab) {
      setActiveTab(preferredTab);
    }
  }, [preferredTab, preferredTabRequest]);

  return (
    <div className="grid gap-3">
      <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
        {t('editor.add')}
      </p>

      <div className="bg-muted grid grid-cols-2 gap-1 rounded-md p-1">
        {(['templates', 'blocks'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'rounded-sm px-2 py-1.5 text-xs font-medium transition-colors',
              activeTab === tab
                ? 'bg-background text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tab === 'templates'
              ? t('editor.templates')
              : t('editor.blocks')}
          </button>
        ))}
      </div>

      <div className="grid gap-3">
        {activeTab === 'templates' ? templates : blocks}
      </div>
    </div>
  );
}
