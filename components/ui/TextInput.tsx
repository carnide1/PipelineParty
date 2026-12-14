import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
};

export function TextInput({ label, className = "", id, ...props }: Props) {
  const inputId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-");
  return (
    <label className="flex w-full flex-col gap-1.5 text-sm">
      <span className="font-medium opacity-80">{label}</span>
      <input
        id={inputId}
        className={`rounded-xl border border-black/10 bg-white px-3 py-2.5 outline-none ring-[var(--pp-accent)] focus:ring-2 ${className}`}
        {...props}
      />
    </label>
  );
}
