import type { ReactNode } from "react";

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header data-reveal className="flex items-end justify-between gap-4 pt-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="font-display text-headline-lg text-ink">{title}</h1>
        {subtitle && <p className="text-body-md text-ink-secondary">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
