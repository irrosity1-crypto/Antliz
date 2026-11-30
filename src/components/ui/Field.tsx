"use client";

import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

// One control surface for every kind of input, so a form never drifts into
// three slightly different boxes. A field is a recessed well rather than a
// raised card — you type into it, so it should look like somewhere to put
// something rather than something sitting on top.
const CONTROL =
  "w-full rounded-2xl bg-surface-low px-4 py-3 text-body-lg text-ink " +
  "placeholder:text-ink-muted shadow-[inset_0_1px_2px_rgb(0_0_0_/_0.04)] " +
  "transition-[box-shadow] duration-[var(--ll-fast)] " +
  "focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 " +
  "focus:ring-offset-bg";

function state(error?: string) {
  return error ? "ring-2 ring-error " : "";
}

type Shared = { label: string; hint?: string; error?: string };

function Wrapper({
  label,
  hint,
  error,
  id,
  hintId,
  errorId,
  children,
}: Shared & { id: string; hintId: string; errorId: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="px-1 text-label-lg text-ink-secondary">
        {label}
      </label>
      {children}
      {error ? (
        <p id={errorId} role="alert" className="px-1 text-body-sm text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="px-1 text-body-sm text-ink-secondary">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function useIds(error?: string, hint?: string) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return { id, hintId, errorId, describedBy: error ? errorId : hint ? hintId : undefined };
}

export function Field({
  label,
  hint,
  error,
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & Shared) {
  const { id, hintId, errorId, describedBy } = useIds(error, hint);
  return (
    <Wrapper {...{ label, hint, error, id, hintId, errorId }}>
      <input
        {...rest}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${CONTROL} ${state(error)}${className}`}
      />
    </Wrapper>
  );
}

export function Textarea({
  label,
  hint,
  error,
  rows = 4,
  className = "",
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & Shared) {
  const { id, hintId, errorId, describedBy } = useIds(error, hint);
  return (
    <Wrapper {...{ label, hint, error, id, hintId, errorId }}>
      <textarea
        {...rest}
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${CONTROL} resize-y leading-relaxed ${state(error)}${className}`}
      />
    </Wrapper>
  );
}

export function Select({
  label,
  hint,
  error,
  className = "",
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & Shared) {
  const { id, hintId, errorId, describedBy } = useIds(error, hint);
  return (
    <Wrapper {...{ label, hint, error, id, hintId, errorId }}>
      <select
        {...rest}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${CONTROL} appearance-none ${state(error)}${className}`}
      >
        {children}
      </select>
    </Wrapper>
  );
}
