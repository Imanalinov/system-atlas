// Даёт единую точку входа во все настройки текущего workspace.

import {
  Boxes,
  FolderLock,
  Globe2,
  Settings,
  Users,
  UsersRound,
} from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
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
        <section className="mb-5 rounded-lg border p-4">
          <div className="flex items-start gap-3">
            <Settings className="text-muted-foreground mt-0.5 size-4" />
            <div>
              <p className="text-sm font-medium">
                {t('settings.defaultAccess')}
              </p>
              <p className="text-muted-foreground mt-1 text-sm">
                {workspace.defaultProjectAccess === 'EXPLICIT'
                  ? t('settings.defaultExplicit')
                  : t('settings.defaultAll')}
              </p>
            </div>
          </div>
        </section>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {links
          .filter((item) => item.visible)
          .map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="bg-card hover:bg-accent/30 flex gap-3 rounded-lg border p-4 transition-colors"
              >
                <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-md">
                  <Icon className="size-4" />
                </span>
                <span>
                  <strong className="block text-sm font-medium">
                    {item.label}
                  </strong>
                  <span className="text-muted-foreground mt-1 block text-sm">
                    {item.description}
                  </span>
                </span>
              </Link>
            );
          })}
      </div>
    </div>
  );
}
