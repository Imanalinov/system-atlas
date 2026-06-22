// Отвечает за выбор иконки блока/поля из курируемого реестра.

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/shared/ui/select';
import { BLOCK_ICON_NAMES, resolveBlockIcon } from '../presets/icons';

type IconPickerProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function IconPicker({ value, onChange, disabled }: IconPickerProps) {
  const Current = resolveBlockIcon(value);

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="w-full">
        <span className="flex items-center gap-2">
          <Current className="size-4" />
          {value}
        </span>
      </SelectTrigger>
      <SelectContent>
        {BLOCK_ICON_NAMES.map((name) => {
          const Icon = resolveBlockIcon(name);

          return (
            <SelectItem key={name} value={name}>
              <span className="flex items-center gap-2">
                <Icon className="size-4" />
                {name}
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
