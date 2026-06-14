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
import type { PaymentNode } from '../types/payment';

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

export function PaymentNodeComponent({ data, selected }: NodeProps<PaymentNode>) {
  const Icon = icons[data.kind];

  return (
    <div className={`payment-node payment-node--${data.kind} ${selected ? 'is-selected' : ''}`}>
      <Handle className="node-handle" type="target" position={Position.Left} />
      <div className="payment-node__icon">
        <Icon size={17} strokeWidth={2} />
      </div>
      <div className="payment-node__copy">
        <div className="payment-node__label">{data.label}</div>
        {data.note ? <div className="payment-node__note">{data.note}</div> : null}
      </div>
      <Handle className="node-handle" type="source" position={Position.Right} />
    </div>
  );
}
