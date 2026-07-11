// Отвечает за выбор системного шаблона или пустого canvas перед созданием diagram project.
import { CreditCard, FilePlus2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';

export type NewDiagramTemplateKey = 'payment-flow';

type NewDiagramDialogProps = {
  open: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (templateKey?: NewDiagramTemplateKey) => void;
};

export function NewDiagramDialog({
  open,
  pending,
  onOpenChange,
  onCreate,
}: NewDiagramDialogProps) {
  const { t } = useTranslation('core');

  return (
    <Dialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('projects.createTitle')}</DialogTitle>
          <DialogDescription>{t('projects.createDescription')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => onCreate('payment-flow')}
            className="hover:border-primary hover:bg-primary/5 focus-visible:ring-ring grid min-h-44 gap-4 rounded-xl border p-5 text-left transition-colors outline-none focus-visible:ring-2 disabled:opacity-60"
          >
            <span className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-lg">
              <CreditCard className="size-6" />
            </span>
            <span className="grid gap-1">
              <strong>{t('projects.paymentTemplateTitle')}</strong>
              <span className="text-muted-foreground text-sm">
                {t('projects.paymentTemplateDescription')}
              </span>
            </span>
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => onCreate()}
            className="hover:border-primary hover:bg-primary/5 focus-visible:ring-ring grid min-h-44 gap-4 rounded-xl border p-5 text-left transition-colors outline-none focus-visible:ring-2 disabled:opacity-60"
          >
            <span className="bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-lg">
              <FilePlus2 className="size-6" />
            </span>
            <span className="grid gap-1">
              <strong>{t('projects.blankTitle')}</strong>
              <span className="text-muted-foreground text-sm">
                {t('projects.blankDescription')}
              </span>
            </span>
          </button>
        </div>
        {pending ? (
          <p className="text-muted-foreground text-sm">{t('projects.creatingDiagram')}</p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
