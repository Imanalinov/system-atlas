// Отвечает за управление пресетами блоков workspace (CRUD пресета и его кастомных полей).

import { Boxes, Lock, Pencil, Plus, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { mainApi } from '@/modules/core/api';
import { PageHeader } from '@/modules/core/components/PageHeader';
import type { Workspace } from '@/modules/core/types';
import { canCreateDiagram } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import {
  createBlockPreset,
  deleteBlockPreset,
  getBlockPresetCategories,
  getBlockPresets,
  updateBlockPreset,
} from '../api/blockPresets';
import {
  BlockPresetEditor,
  makeDraftField,
  type DraftPreset,
} from '../components/BlockPresetEditor';
import { DEFAULT_BLOCK_ACCENT, resolveBlockAccent } from '../presets/accents';
import { resolveBlockIcon } from '../presets/icons';
import type {
  BlockPreset,
  BlockPresetCategory,
  BlockPresetFieldPayload,
} from '../types/presets';
import { cn } from '@/shared/lib/utils';

const ALL_TAB = 'all';
const UNCATEGORIZED_TAB = 'uncategorized';

const newDraft = (): DraftPreset => ({
  name: '',
  icon: 'Server',
  accent: DEFAULT_BLOCK_ACCENT,
  categoryId: null,
  fields: [],
});

const presetToDraft = (preset: BlockPreset): DraftPreset => ({
  id: preset.id,
  name: preset.name,
  icon: preset.icon,
  accent: preset.accent ?? DEFAULT_BLOCK_ACCENT,
  categoryId: preset.categoryId ?? null,
  fields: preset.fields.map((field) => ({
    ...makeDraftField(),
    label: field.label,
    type: field.type,
    icon: field.icon ?? '',
    options: (field.options ?? []).join(', '),
    isRequired: field.isRequired,
  })),
});

const parseOptions = (raw: string) =>
  Array.from(
    new Set(
      raw
        .split(',')
        .map((option) => option.trim())
        .filter(Boolean),
    ),
  );

const draftToPayload = (draft: DraftPreset) => ({
  name: draft.name.trim(),
  icon: draft.icon,
  accent: draft.accent,
  fields: draft.fields.map(
    (field): BlockPresetFieldPayload => ({
      label: field.label.trim(),
      type: field.type,
      icon: field.icon || undefined,
      options: field.type === 'SELECT' ? parseOptions(field.options) : undefined,
      isRequired: field.isRequired,
    }),
  ),
});

const validateDraft = (draft: DraftPreset): string | null => {
  if (!draft.name.trim()) {
    return 'Название пресета обязательно';
  }
  for (const field of draft.fields) {
    if (!field.label.trim()) {
      return 'У каждого поля должно быть название';
    }
    if (field.type === 'SELECT' && parseOptions(field.options).length === 0) {
      return 'У SELECT-поля должен быть хотя бы один вариант';
    }
  }
  return null;
};

export function WorkspaceBlockPresetsPage() {
  const { workspaceId = '' } = useParams();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [presets, setPresets] = useState<BlockPreset[]>([]);
  const [categories, setCategories] = useState<BlockPresetCategory[]>([]);
  const [draft, setDraft] = useState<DraftPreset | null>(null);
  const [activeTab, setActiveTab] = useState<string>(ALL_TAB);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const canEdit = canCreateDiagram(workspace?.role);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [workspaceData, presetData, categoryData] = await Promise.all([
        mainApi.getWorkspace(workspaceId),
        getBlockPresets(workspaceId),
        getBlockPresetCategories(workspaceId),
      ]);
      setWorkspace(workspaceData);
      setPresets(presetData);
      setCategories(categoryData);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (workspaceId) load();
  }, [load, workspaceId]);

  // Вкладки сегментов + «Other» для пресетов без категории.
  const tabs = useMemo(() => {
    const base = [
      { id: ALL_TAB, name: 'All' },
      ...categories.map((category) => ({ id: category.id, name: category.name })),
    ];
    if (presets.some((preset) => !preset.categoryId)) {
      base.push({ id: UNCATEGORIZED_TAB, name: 'Other' });
    }
    return base;
  }, [categories, presets]);

  const visiblePresets = useMemo(() => {
    const query = search.trim().toLowerCase();
    return presets.filter((preset) => {
      const tabMatch =
        activeTab === ALL_TAB
          ? true
          : activeTab === UNCATEGORIZED_TAB
            ? !preset.categoryId
            : preset.categoryId === activeTab;
      const searchMatch = !query || preset.name.toLowerCase().includes(query);
      return tabMatch && searchMatch;
    });
  }, [presets, activeTab, search]);

  const saveDraft = async () => {
    if (!draft) return;

    const validationError = validateDraft(draft);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const payload = draftToPayload(draft);
      if (draft.id) {
        await updateBlockPreset(workspaceId, draft.id, {
          ...payload,
          categoryId: draft.categoryId,
        });
      } else {
        await createBlockPreset(workspaceId, {
          ...payload,
          categoryId: draft.categoryId ?? undefined,
        });
      }
      setDraft(null);
      await load();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  };

  const removeDraft = async () => {
    if (!draft?.id) return;

    setError('');
    setIsSaving(true);
    try {
      await deleteBlockPreset(workspaceId, draft.id);
      setDraft(null);
      await load();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  };

  if (!isLoading && workspace && !canEdit) {
    return <Navigate to={`/main/workspaces/${workspace.id}/projects`} replace />;
  }

  return (
    <>
      <PageHeader
        eyebrow="Workspace settings"
        title="Block presets"
        description={workspace?.name ?? null}
        action={
          !draft ? (
            <Button type="button" size="sm" onClick={() => setDraft(newDraft())}>
              <Plus />
              New preset
            </Button>
          ) : null
        }
      />

      <StatusMessage message={error} tone="error" />

      <section className="mt-4 grid gap-6">
        {draft ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {draft.id ? 'Edit preset' : 'New preset'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BlockPresetEditor
                draft={draft}
                categories={categories}
                isSaving={isSaving}
                onChange={setDraft}
                onSubmit={saveDraft}
                onCancel={() => {
                  setDraft(null);
                  setError('');
                }}
                onDelete={draft.id ? removeDraft : undefined}
              />
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Boxes className="size-4" />
              Presets
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-3">
              <div className="relative">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search blocks..."
                  className="pl-9"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tabs.map((tab) => (
                  <Button
                    key={tab.id}
                    type="button"
                    size="sm"
                    variant={activeTab === tab.id ? 'default' : 'outline'}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.name}
                  </Button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <p className="text-muted-foreground text-sm">Loading presets...</p>
            ) : null}
            {!isLoading && visiblePresets.length === 0 ? (
              <p className="text-muted-foreground text-sm">No presets found.</p>
            ) : null}
            <div className="grid gap-2">
              {visiblePresets.map((preset) => {
                const Icon = resolveBlockIcon(preset.icon);

                return (
                  <div
                    key={preset.id}
                    className="flex items-center gap-3 rounded-lg border p-3"
                  >
                    <span
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-md',
                        resolveBlockAccent(preset.accent),
                      )}
                    >
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <strong className="truncate text-sm font-medium">{preset.name}</strong>
                        {preset.isSystem ? (
                          <Badge variant="secondary" className="gap-1">
                            <Lock className="size-3" />
                            System
                          </Badge>
                        ) : null}
                      </div>
                      <span className="text-muted-foreground text-xs">
                        {preset.fields.length} field{preset.fields.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    {!preset.isSystem && canEdit ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setError('');
                          setDraft(presetToDraft(preset));
                        }}
                      >
                        <Pencil />
                        Edit
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
