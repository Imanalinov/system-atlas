// Отвечает за единый заголовок контентных страниц.

import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

type PageHeaderBackLink = {
  to: string;
  label: string;
};

type PageHeaderProps = {
  backLink?: PageHeaderBackLink;
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
};

export function PageHeader({
  backLink,
  eyebrow,
  title,
  description,
  action,
}: PageHeaderProps) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div className="grid gap-1">
        {backLink ? (
          <Link
            to={backLink.to}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 mb-2 inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium transition-colors outline-none focus-visible:ring-[3px]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {backLink.label}
          </Link>
        ) : null}
        {eyebrow ? (
          <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <div className="text-muted-foreground text-sm">{description}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
