// Deliberately not a client module: server components render `<Link>` styled as
// a button, and they cannot call a function from behind a "use client"
// boundary. Both import from here.

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold " +
  "transition-[transform,filter,background-color,box-shadow] " +
  "duration-[var(--ll-fast)] ease-[var(--ll-ease-out)] " +
  // Pressing shrinks the control slightly. On a touch screen that is the only
  // feedback there is, since haptics are absent on iOS.
  "active:scale-95 motion-reduce:active:scale-100 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent " +
  "focus-visible:ring-offset-2 focus-visible:ring-offset-bg " +
  "disabled:pointer-events-none disabled:opacity-50 " +
  "motion-reduce:transition-none";

export const BUTTON_SIZES = {
  sm: "px-3.5 py-2 text-label-lg",
  md: "px-5 py-2.5 text-body-md",
  lg: "px-6 py-3.5 text-body-lg",
} as const;

export const BUTTON_VARIANTS = {
  // The gradient runs terracotta to coral: the brand's two ends, and the reason
  // the primary action never looks like a flat swatch.
  primary:
    "bg-gradient-to-tr from-accent to-accent-bright text-on-accent shadow-md " +
    "hover:brightness-105",
  secondary: "bg-accent-tint text-accent hover:brightness-[0.97]",
  quiet: "bg-surface text-ink shadow-sm hover:bg-surface-low",
  ghost: "text-ink-secondary hover:bg-surface-elevated hover:text-ink",
  danger: "bg-error text-white shadow-md hover:brightness-110",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

/** The same styling for things that navigate rather than act. */
export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className = "",
) {
  return `${BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${className}`;
}
