// Подмодуль diagrams: Отвечает за поиск и выбор иконки блока/поля из курируемого реестра.

import { Check, ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/shared/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import {
  BLOCK_ICON_NAMES,
  resolveBlockIcon,
} from '@/directions/diagrams/block-presets/config/icons';

type IconPickerProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function IconPicker({ value, onChange, disabled }: IconPickerProps) {
  const { t } = useTranslation('diagrams');
  const [open, setOpen] = useState(false);
  const Current = resolveBlockIcon(value);

  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={t('presets.selectIcon')}
          disabled={disabled}
          className="w-full justify-between px-3 font-normal"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Current className="size-4 shrink-0" />
            <span className="truncate">{value || t('presets.selectIcon')}</span>
          </span>
          <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-56 p-0"
      >
        <Command>
          <CommandInput placeholder={t('presets.searchIcons')} />
          <CommandList>
            <CommandEmpty>{t('presets.noIconsFound')}</CommandEmpty>
            <CommandGroup>
              {BLOCK_ICON_NAMES.map((name) => {
                const Icon = resolveBlockIcon(name);

                return (
                  <CommandItem
                    key={name}
                    value={name}
                    onSelect={() => {
                      onChange(name);
                      setOpen(false);
                    }}
                  >
                    <Icon className="size-4" />
                    <span className="truncate">{name}</span>
                    <Check
                      className={cn(
                        'ml-auto size-4',
                        value === name ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
