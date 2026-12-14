import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
};

const styles: Record<NonNullable<Props["variant"]>, string> = {
  primary:
    "bg-[var(--pp-accent)] text-white hover:brightness-110 disabled:opacity-50",
  secondary:
    "bg-white text-[var(--foreground)] border border-black/10 hover:bg-black/5 disabled:opacity-50",
  ghost: "bg-transparent text-[var(--foreground)] hover:bg-black/5 disabled:opacity-50",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: Props) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition ${styles[variant]} ${className}`}
      {...props}
    />
  );
}
