// Подмодуль diagrams: Отвечает за числовое поле геометрии: Enter и blur применяют значение, Escape отменяет.

import { useEffect, useRef, useState } from 'react';
import { Input } from '@/shared/ui/input';

type GeometryInputProps = {
  label: string;
  value?: number;
  min?: number;
  disabled: boolean;
  onBegin: () => void;
  onChange: (value: number) => void;
  onEnd: () => void;
};

export function GeometryInput({
  label,
  value,
  min,
  disabled,
  onBegin,
  onChange,
  onEnd,
}: GeometryInputProps) {
  const [draft, setDraft] = useState(value === undefined ? '' : String(value));
  const focusedRef = useRef(false);
  // blur срабатывает раньше, чем применится сброшенный draft, поэтому отмену помечаем явно.
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(value === undefined ? '' : String(value));
    }
  }, [value]);

  return (
    <label className="grid gap-1">
      <span className="text-muted-foreground text-[10px] font-medium uppercase">
        {label}
      </span>
      <Input
        type="number"
        step="1"
        min={min}
        value={draft}
        disabled={disabled}
        className="h-8"
        onFocus={() => {
          focusedRef.current = true;
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          focusedRef.current = false;
          const cancelled = cancelledRef.current;
          cancelledRef.current = false;
          const parsed = Number(draft);
          if (!cancelled && draft.trim() !== '' && Number.isFinite(parsed)) {
            if (parsed !== value) {
              onBegin();
              onChange(parsed);
            }
          } else {
            setDraft(value === undefined ? '' : String(value));
          }
          onEnd();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          }
          if (event.key === 'Escape') {
            cancelledRef.current = true;
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}
