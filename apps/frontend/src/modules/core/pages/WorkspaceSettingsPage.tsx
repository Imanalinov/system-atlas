// Даёт единую точку входа во все настройки текущего workspace.

import {
  ArrowRight,
  Boxes,
  FolderLock,
  Globe2,
  ShieldCheck,
  Settings,
  Users,
  UsersRound,
} from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateDiagram, canManageInvitations } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';
import type { Workspace } from '../types';

type SettingsLink = {
  to: string;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  visible: boolean;
};

export function WorkspaceSettingsPage() {
  const { t } = useTranslation('core');
  const { workspaceId = '' } = useParams();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    mainApi
      .getWorkspace(workspaceId)
      .then(setWorkspace)
      .catch((caught) => setError(getFriendlyErrorMessage(caught)));
  }, [workspaceId]);

  const canManage = canManageInvitations(workspace?.role);
  const links: SettingsLink[] = [
    {
      to: 'members',
      label: t('settings.members'),
      description: t('settings.membersDescription'),
      icon: Users,
      visible: canManage,
    },
    {
      to: 'groups',
      label: t('settings.groups'),
      description: t('settings.groupsDescription'),
      icon: UsersRound,
      visible: canManage,
    },
    {
      to: 'project-access',
      label: t('settings.projectAccess'),
      description: t('settings.projectAccessDescription'),
      icon: FolderLock,
      visible: canManage,
    },
    {
      to: 'published-diagrams',
      label: t('settings.published'),
      description: t('settings.publishedDescription'),
      icon: Globe2,
      visible: true,
    },
    {
      to: 'block-presets',
      label: t('settings.blockPresets'),
      description: t('settings.blockPresetsDescription'),
      icon: Boxes,
      visible: canCreateDiagram(workspace?.role),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={t('settings.eyebrow')}
        title={t('settings.title')}
        description={workspace?.name}
        action={
          workspace ? <Badge variant="secondary">{workspace.role}</Badge> : null
        }
      />
      <StatusMessage message={error} tone="error" />
      {workspace ? (
        <section className="bg-card mb-8 overflow-hidden rounded-xl border shadow-sm">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-xl">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-medium">{t('settings.defaultAccess')}</p>
                <p className="text-muted-foreground mt-1 max-w-2xl text-sm leading-relaxed">
                  {workspace.defaultProjectAccess === 'EXPLICIT'
                    ? t('settings.defaultExplicit')
                    : t('settings.defaultAll')}
                </p>
              </div>
            </div>
            <Badge variant="secondary" className="w-fit shrink-0">
              {workspace.defaultProjectAccess === 'EXPLICIT'
                ? t('settings.defaultExplicitLabel')
                : t('settings.defaultAllLabel')}
            </Badge>
          </div>
          {canManage ? (
            <div className="bg-muted/35 border-t px-5 py-3">
              <Link
                to="project-access"
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1.5 rounded-sm text-sm font-medium transition-colors outline-none focus-visible:ring-[3px]"
              >
                <Settings className="size-4" aria-hidden="true" />
                {t('settings.manageAccess')}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </section>
      ) : null}
      <section>
        <div className="mb-4">
          <h2 className="text-base font-semibold">
            {t('settings.sectionsTitle')}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            {t('settings.sectionsDescription')}
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {links
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group bg-card hover:border-primary/35 hover:shadow-primary/5 focus-visible:border-ring focus-visible:ring-ring/50 flex min-h-36 flex-col rounded-xl border p-5 shadow-sm transition-[border-color,box-shadow,transform] outline-none hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-[3px]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors">
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <ArrowRight
                      className="text-muted-foreground/60 group-hover:text-primary size-4 transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-auto pt-5">
                    <h3 className="text-sm font-semibold">{item.label}</h3>
                    <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </Link>
              );
            })}
        </div>
      </section>
    </div>
  );
}
