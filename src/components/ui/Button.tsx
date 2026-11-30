"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { haptics } from "@/motion/haptics";
import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/buttonStyles";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  onClick,
  children,
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, className)}
      onClick={(e) => {
        // Every real press gets a small haptic tick where the platform allows it.
        haptics.tap();
        onClick?.(e);
      }}
    >
      {loading && (
        <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-current" />
      )}
      {children}
    </button>
  );
}
