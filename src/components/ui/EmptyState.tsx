import type { ReactNode } from "react";

type Props = {
  title: string;
  body: string;
  /** The one thing to do about it. */
  action?: ReactNode;
  icon?: ReactNode;
};

// An archive starts empty, and for a family expecting a child it stays nearly
// empty for months. This state is the product's first impression far more often
// than a full one, so it is written rather than left to a shrugging "No items"
// — and it always offers the next step rather than only describing the gap.
export function EmptyState({ title, body, action, icon }: Props) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl bg-surface-elevated px-6 py-14 text-center">
      {icon && (
        <span
          aria-hidden
          className="grid size-12 place-items-center rounded-full bg-accent-tint text-accent"
        >
          {icon}
        </span>
      )}
      <h3 className="font-display text-headline-sm text-ink">{title}</h3>
      <p className="max-w-sm text-body-md text-ink-secondary text-balance">{body}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
