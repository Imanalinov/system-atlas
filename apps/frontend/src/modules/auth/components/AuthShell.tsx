// Отвечает за общий каркас экранов авторизации: фон, бренд и тему.

import type { ReactNode } from 'react';
import { Hexagon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { LanguageToggle } from '@/shared/ui/language-toggle';
import { ThemeToggle } from '@/shared/ui/theme-toggle';

type AuthShellProps = {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <main className="bg-background relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Тонкая техническая сетка, затухающая к краям. */}
        <div
          className="absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
        {/* Одно мягкое акцентное свечение сверху. */}
        <div className="bg-primary/10 absolute -top-40 left-1/2 h-[26rem] w-[26rem] -translate-x-1/2 rounded-full blur-3xl" />
      </div>

      <div className="absolute top-4 right-4 flex items-center gap-1">
        <LanguageToggle />
        <ThemeToggle />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <span className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-md">
            <Hexagon className="size-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight">System Atlas</span>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{title}</CardTitle>
            {description ? <CardDescription>{description}</CardDescription> : null}
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>

        {footer ? (
          <div className="text-muted-foreground mt-6 text-center text-sm">{footer}</div>
        ) : null}
      </div>
    </main>
  );
}
