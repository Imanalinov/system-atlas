// Отвечает за отображение платёжного блока внутри canvas редактора.

import type { NodeProps } from '@xyflow/react';
import { Handle, Position } from '@xyflow/react';
import {
  Building2,
  CircleDollarSign,
  CreditCard,
  Database,
  Globe2,
  Landmark,
  ShieldCheck,
  User,
} from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { PaymentNode, PaymentNodeKind } from '../types/payment';

const icons = {
  actor: User,
  merchant: CreditCard,
  backend: Building2,
  payment: CircleDollarSign,
  bank: Landmark,
  optional: ShieldCheck,
  webhook: Globe2,
  database: Database,
};

const accentByKind: Record<PaymentNodeKind, string> = {
  actor: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  merchant: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  backend: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  payment: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  bank: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  optional: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
  webhook: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  database: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
};

export function PaymentNodeComponent({ data, selected }: NodeProps<PaymentNode>) {
  const Icon = icons[data.kind];

  return (
    <div
      className={cn(
        'bg-card text-card-foreground flex max-w-64 items-start gap-3 rounded-lg border px-3.5 py-2.5 shadow-sm transition-shadow',
        selected && 'ring-primary ring-2',
      )}
    >
      <Handle type="target" position={Position.Left} className="!size-2 !border-background !bg-primary" />
      <div
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-md',
          accentByKind[data.kind],
        )}
      >
        <Icon size={17} strokeWidth={2} />
      </div>
      <div className="grid gap-0.5">
        <div className="text-sm leading-tight font-medium">{data.label}</div>
        {data.note ? <div className="text-muted-foreground text-xs">{data.note}</div> : null}
      </div>
      <Handle type="source" position={Position.Right} className="!size-2 !border-background !bg-primary" />
    </div>
  );
}
