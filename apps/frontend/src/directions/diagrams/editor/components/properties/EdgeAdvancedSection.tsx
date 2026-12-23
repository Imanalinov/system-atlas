// Подмодуль diagrams: Отвечает за привязку концов связи и маркеры: редкие настройки под раскрывающимся блоком.

import { useTranslation } from 'react-i18next';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  EDGE_MARKER_KINDS,
  kindToMarker,
  markerToKind,
  type EdgeMarkerKind,
} from '@/directions/diagrams/core/model/edgeMarkers';
import type { CanvasFlowEdge } from '@/directions/diagrams/core/model/editor';

type EdgeAdvancedSectionProps = {
  edge: CanvasFlowEdge;
  editable: boolean;
  onPatch: (patch: Partial<CanvasFlowEdge>) => void;
  onSetAutoAttach: (enabled: boolean) => void;
};

export function EdgeAdvancedSection({
  edge,
  editable,
  onPatch,
  onSetAutoAttach,
}: EdgeAdvancedSectionProps) {
  const { t } = useTranslation('diagrams');

  // Локализованная подпись маркера конца связи (literal-ключи для типизированного t).
  const markerLabel = (kind: EdgeMarkerKind) => {
    switch (kind) {
      case 'none':
        return t('editor.markerNone');
      case 'arrow':
        return t('editor.markerArrow');
      case 'arrowclosed':
        return t('editor.markerArrowClosed');
    }
  };

  return (
    <details className="group rounded-md border">
      <summary className="text-muted-foreground hover:text-foreground cursor-pointer px-3 py-2 text-xs font-medium">
        {t('editor.advancedConnection')}
      </summary>
      <div className="grid gap-4 border-t p-3">
        <div className="grid gap-2">
          <Label>{t('editor.attachment')}</Label>
          <Select
            value={
              edge.data?.sourceAuto && edge.data?.targetAuto ? 'auto' : 'fixed'
            }
            onValueChange={(value) => onSetAutoAttach(value === 'auto')}
            disabled={!editable}
          >
            <SelectTrigger className="w-full" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">{t('editor.attachmentAuto')}</SelectItem>
              <SelectItem value="fixed">
                {t('editor.attachmentFixed')}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-2">
            <Label>{t('editor.markerStart')}</Label>
            <Select
              value={markerToKind(edge.markerStart)}
              onValueChange={(value) =>
                onPatch({
                  markerStart: kindToMarker(value as EdgeMarkerKind),
                })
              }
              disabled={!editable}
            >
              <SelectTrigger className="w-full" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EDGE_MARKER_KINDS.map((kind) => (
                  <SelectItem key={kind} value={kind}>
                    {markerLabel(kind)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>{t('editor.markerEnd')}</Label>
            <Select
              value={markerToKind(edge.markerEnd)}
              onValueChange={(value) =>
                onPatch({
                  markerEnd: kindToMarker(value as EdgeMarkerKind),
                })
              }
              disabled={!editable}
            >
              <SelectTrigger className="w-full" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EDGE_MARKER_KINDS.map((kind) => (
                  <SelectItem key={kind} value={kind}>
                    {markerLabel(kind)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {editable ? (
          <p className="text-muted-foreground text-xs">
            {t('editor.reconnectHint')}
          </p>
        ) : null}
      </div>
    </details>
  );
}
