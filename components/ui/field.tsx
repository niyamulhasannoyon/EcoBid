import type { InputHTMLAttributes, ReactNode } from "react";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  inputClassName?: string;
  trailing?: ReactNode;
}

export function Field({
  label,
  error,
  hint,
  id,
  inputClassName = "",
  trailing,
  ...props
}: FieldProps) {
  const fieldId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-xs font-medium text-zinc-300">
        {label}
      </label>
      <div className="relative">
        <input
          id={fieldId}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
          }
          className={`h-11 w-full rounded-md border bg-[#09090B] px-3 text-sm text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 ${
            error ? "border-rose-500/70" : "border-zinc-800"
          } ${inputClassName}`}
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs text-rose-400">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-xs text-zinc-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
