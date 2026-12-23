// Показывает правило доступа к проектам workspace по умолчанию и меняет его.

import { Check, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { WorkspaceDefaultProjectAccess } from '../../types';

type WorkspaceDefaultAccessCardProps = {
  value: WorkspaceDefaultProjectAccess;
  busy: boolean;
  onChange: (value: WorkspaceDefaultProjectAccess) => void;
};

export function WorkspaceDefaultAccessCard({
  value,
  busy,
  onChange,
}: WorkspaceDefaultAccessCardProps) {
  const { t } = useTranslation('core');
  const options: Array<{
    value: WorkspaceDefaultProjectAccess;
    title: string;
    description: string;
  }> = [
    {
      value: 'ALL_MEMBERS',
      title: t('projectAccess.allMembers'),
      description: t('projectAccess.allMembersDescription'),
    },
    {
      value: 'EXPLICIT',
      title: t('projectAccess.explicitOnly'),
      description: t('projectAccess.explicitOnlyDescription'),
    },
  ];

  return (
    <Card className="mb-7">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="size-4" aria-hidden="true" />
          {t('projectAccess.workspaceDefault')}
        </CardTitle>
        <p className="text-muted-foreground text-sm">
          {t('projectAccess.workspaceDefaultDescription')}
        </p>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            disabled={busy}
            className={cn(
              'hover:bg-accent/30 focus-visible:border-ring focus-visible:ring-ring/50 relative rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-60',
              value === option.value && 'border-primary bg-primary/5',
            )}
            onClick={() => onChange(option.value)}
          >
            <span className="flex items-start justify-between gap-4">
              <span>
                <strong className="block text-sm font-medium">
                  {option.title}
                </strong>
                <span className="text-muted-foreground mt-1 block text-sm leading-relaxed">
                  {option.description}
                </span>
              </span>
              {value === option.value ? (
                <span className="bg-primary text-primary-foreground flex size-5 shrink-0 items-center justify-center rounded-full">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
              ) : null}
            </span>
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
