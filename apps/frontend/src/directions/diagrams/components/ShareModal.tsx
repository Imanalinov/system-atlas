// Отвечает за модалку публикации схемы и копирования embed-кода.

import { Check, Copy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import type { Diagram } from '../types/payment';

type Props = {
  diagram: Diagram;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ShareModal({ diagram, open, onOpenChange }: Props) {
  const [copied, setCopied] = useState<'url' | 'embed' | null>(null);
  const publicUrl = useMemo(() => {
    const id = diagram.publicId ?? diagram.id ?? 'draft';
    return `${window.location.origin}/d/${id}`;
  }, [diagram.id, diagram.publicId]);

  const embedCode = `<iframe src="${publicUrl}" title="${diagram.title}" width="100%" height="560" style="border:0;border-radius:8px;overflow:hidden"></iframe>`;

  const copy = async (value: string, key: 'url' | 'embed') => {
    await navigator.clipboard.writeText(value);
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1600);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Public embed</DialogTitle>
          <DialogDescription>Поделитесь публичной ссылкой или встройте схему через iframe.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          <Label htmlFor="public-url">Public URL</Label>
          <div className="flex gap-2">
            <Input id="public-url" readOnly value={publicUrl} />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => copy(publicUrl, 'url')}
              aria-label="Copy public URL"
            >
              {copied === 'url' ? <Check /> : <Copy />}
            </Button>
          </div>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="embed-code">Iframe code</Label>
          <div className="flex gap-2">
            <Textarea id="embed-code" readOnly value={embedCode} className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => copy(embedCode, 'embed')}
              aria-label="Copy iframe code"
            >
              {copied === 'embed' ? <Check /> : <Copy />}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
