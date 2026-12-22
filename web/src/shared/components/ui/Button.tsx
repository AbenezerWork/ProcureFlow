import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  /** Shows a spinner and blocks repeat clicks while an action is in flight. */
  busy?: boolean;
};

const variants = {
  primary: "button button-primary",
  secondary: "button button-secondary",
  ghost: "button button-ghost",
  danger: "button button-danger",
};

export function Button({ busy = false, children, className = "", disabled, variant = "primary", ...props }: ButtonProps) {
  return (
    <button
      aria-busy={busy || undefined}
      className={`${variants[variant]} ${className}`}
      disabled={disabled || busy}
      {...props}
    >
      {busy ? <span aria-hidden="true" className="button-spinner" /> : null}
      {children}
    </button>
  );
}
