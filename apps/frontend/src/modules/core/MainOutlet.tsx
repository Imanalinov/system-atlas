// Отвечает за main outlet: сайдбар (workspace switcher, навигация) и router outlet.

import {
  Boxes,
  FolderKanban,
  Globe2,
  Hexagon,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import {
  canCreateDiagram,
  canDeleteWorkspace,
  canManageInvitations,
  canRenameWorkspace,
} from '@/shared/types/roles';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { RenameDialog } from '@/shared/ui/RenameDialog';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { ThemeToggle } from '@/shared/ui/theme-toggle';
import { useAuth } from '../auth/authContext';
import { mainApi } from './api';
import { CommandPalette } from './components/CommandPalette';
import type { Workspace } from './types';

// Спец-значение пункта списка для создания нового workspace.
const CREATE_WORKSPACE_VALUE = '__create-workspace__';

function NavItem({
  to,
  icon: Icon,
  children,
}: {
  to: string;
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'relative flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
          isActive
            ? 'bg-sidebar-accent/50 text-sidebar-accent-foreground'
            : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <span className="bg-primary absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full" />
          ) : null}
          <Icon className="size-4" />
          {children}
        </>
      )}
    </NavLink>
  );
}

export function MainOutlet() {
  const { t } = useTranslation(['core', 'common']);
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, logout } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [error, setError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [createError, setCreateError] = useState('');
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Глобальный хоткей ⌘K / Ctrl+K открывает командную палитру.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === workspaceId) ?? workspaces[0],
    [workspaceId, workspaces],
  );

  // Авто-выбор workspace по умолчанию делаем только на голом /main, иначе
  // редирект сбивал бы переходы на вложенные маршруты без :workspaceId (например, страницу проекта).
  const isBareMainRoute = location.pathname === '/main' || location.pathname === '/main/';

  const loadWorkspaces = useCallback(async () => {
    try {
      const data = await mainApi.getWorkspaces();
      setWorkspaces(data);
      if (!workspaceId && data[0] && isBareMainRoute) {
        navigate(`/main/workspaces/${data[0].id}/projects`, { replace: true });
      }
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    }
  }, [navigate, workspaceId, isBareMainRoute]);

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  const handleSelectChange = (value: string) => {
    if (value === CREATE_WORKSPACE_VALUE) {
      // Откладываем открытие, чтобы Radix Select успел закрыться и не перехватил фокус.
      setTimeout(() => setIsCreateOpen(true), 0);
      return;
    }
    navigate(`/main/workspaces/${value}/projects`);
  };

  const handleCreateOpenChange = (open: boolean) => {
    setIsCreateOpen(open);
    if (!open) {
      setNewWorkspaceName('');
      setCreateError('');
    }
  };

  const createWorkspace = async (event: FormEvent) => {
    event.preventDefault();
    const name = newWorkspaceName.trim();
    if (!name || name.length > 80) {
      setCreateError(t('workspaceDialog.nameRequired'));
      return;
    }

    setIsCreatingWorkspace(true);
    setCreateError('');
    try {
      const workspace = await mainApi.createWorkspace({ name });
      setNewWorkspaceName('');
      setIsCreateOpen(false);
      await loadWorkspaces();
      navigate(`/main/workspaces/${workspace.id}/projects`);
    } catch (caught) {
      setCreateError(getFriendlyErrorMessage(caught));
    } finally {
      setIsCreatingWorkspace(false);
    }
  };

  const initials = (currentUser?.name ?? '?')
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="bg-background flex min-h-screen flex-col md:flex-row">
      <aside className="bg-sidebar border-sidebar-border flex w-full shrink-0 flex-col gap-4 border-b p-4 md:min-h-screen md:w-64 md:border-r md:border-b-0">
        <Link to="/" className="flex items-center gap-2 px-1 py-1">
          <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-md">
            <Hexagon className="size-[18px]" />
          </span>
          <span className="font-semibold tracking-tight">System Atlas</span>
        </Link>

        <div className="grid gap-1.5">
          <span className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
            {t('nav.workspace')}
          </span>
          <Select value={selectedWorkspace?.id ?? ''} onValueChange={handleSelectChange}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={t('nav.selectWorkspace')} />
            </SelectTrigger>
            <SelectContent>
              {workspaces.map((workspace) => (
                <SelectItem key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </SelectItem>
              ))}
              <SelectItem
                value={CREATE_WORKSPACE_VALUE}
                className="text-muted-foreground border-border mt-1 border-t"
              >
                <Plus />
                {t('nav.newWorkspace')}
              </SelectItem>
            </SelectContent>
          </Select>

          {selectedWorkspace &&
          (canRenameWorkspace(selectedWorkspace.role) ||
            canDeleteWorkspace(selectedWorkspace.role)) ? (
            <div className="flex items-center gap-1">
              {canRenameWorkspace(selectedWorkspace.role) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('workspaceActions.rename')}
                  title={t('workspaceActions.rename')}
                  onClick={() => setIsRenameOpen(true)}
                >
                  <Pencil />
                </Button>
              ) : null}
              {canDeleteWorkspace(selectedWorkspace.role) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:text-destructive"
                  aria-label={t('workspaceActions.delete')}
                  title={
                    workspaces.length <= 1
                      ? t('workspaceActions.lastWorkspaceHint')
                      : t('workspaceActions.delete')
                  }
                  disabled={workspaces.length <= 1}
                  onClick={() => setIsDeleteOpen(true)}
                >
                  <Trash2 />
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setIsPaletteOpen(true)}
          className="text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/60 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm transition-colors"
        >
          <Search className="size-4" />
          <span>{t('nav.search')}</span>
          <kbd className="bg-muted text-muted-foreground ml-auto rounded px-1.5 py-0.5 font-mono text-[10px]">
            ⌘K
          </kbd>
        </button>

        {selectedWorkspace ? (
          <nav className="grid gap-1">
            <NavItem to={`/main/workspaces/${selectedWorkspace.id}/projects`} icon={FolderKanban}>
              {t('nav.projects')}
            </NavItem>
            <NavItem
              to={`/main/workspaces/${selectedWorkspace.id}/settings/published-diagrams`}
              icon={Globe2}
            >
              {t('nav.publishedDiagrams')}
            </NavItem>
            {canCreateDiagram(selectedWorkspace.role) ? (
              <NavItem
                to={`/main/workspaces/${selectedWorkspace.id}/settings/block-presets`}
                icon={Boxes}
              >
                {t('nav.blockPresets')}
              </NavItem>
            ) : null}
            {canManageInvitations(selectedWorkspace.role) ? (
              <NavItem
                to={`/main/workspaces/${selectedWorkspace.id}/settings/members`}
                icon={Users}
              >
                {t('nav.members')}
              </NavItem>
            ) : null}
          </nav>
        ) : null}

        <StatusMessage message={error} tone="error" />

        <div className="mt-auto grid min-w-0 gap-3">
          <div className="bg-card flex min-w-0 items-center gap-3 rounded-lg border p-2.5">
            <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{currentUser?.name}</p>
              <p className="text-muted-foreground truncate text-xs">{currentUser?.email}</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center justify-between">
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut />
              {t('nav.logout')}
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-5xl px-6 py-8 md:px-10">
          <Outlet />
        </div>
      </main>

      <Dialog open={isCreateOpen} onOpenChange={handleCreateOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('workspaceDialog.title')}</DialogTitle>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={createWorkspace}>
            <div className="grid gap-2">
              <Label htmlFor="new-workspace-name">{t('common:field.name')}</Label>
              <Input
                id="new-workspace-name"
                autoFocus
                maxLength={80}
                placeholder={t('workspaceDialog.namePlaceholder')}
                value={newWorkspaceName}
                onChange={(event) => setNewWorkspaceName(event.target.value)}
              />
            </div>

            <StatusMessage message={createError} tone="error" />

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  {t('common:action.cancel')}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isCreatingWorkspace}>
                <Plus />
                {isCreatingWorkspace ? t('common:action.creating') : t('common:action.create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {selectedWorkspace ? (
        <RenameDialog
          open={isRenameOpen}
          onOpenChange={setIsRenameOpen}
          title={t('workspaceActions.renameTitle')}
          label={t('common:field.name')}
          initialValue={selectedWorkspace.name}
          maxLength={80}
          onSubmit={async (name) => {
            await mainApi.renameWorkspace(selectedWorkspace.id, name);
            await loadWorkspaces();
          }}
        />
      ) : null}

      {selectedWorkspace ? (
        <ConfirmDialog
          open={isDeleteOpen}
          onOpenChange={setIsDeleteOpen}
          title={t('workspaceActions.deleteTitle')}
          description={t('workspaceActions.deleteDescription', {
            name: selectedWorkspace.name,
          })}
          confirmLabel={t('workspaceActions.deleteConfirm')}
          destructive
          onConfirm={async () => {
            await mainApi.deleteWorkspace(selectedWorkspace.id);
            // Перечитываем список и уводим пользователя в первый оставшийся workspace.
            const remaining = await mainApi.getWorkspaces();
            setWorkspaces(remaining);
            navigate(
              remaining[0]
                ? `/main/workspaces/${remaining[0].id}/projects`
                : '/main',
              { replace: true },
            );
          }}
        />
      ) : null}

      <CommandPalette
        open={isPaletteOpen}
        onOpenChange={setIsPaletteOpen}
        workspaces={workspaces}
        selectedWorkspace={selectedWorkspace}
      />
    </div>
  );
}
