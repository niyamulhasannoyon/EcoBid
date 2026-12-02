import type { InputHTMLAttributes } from "react";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Field({ label, error, hint, id, ...props }: FieldProps) {
  const fieldId = id ?? props.name;
  return (
    <div className="space-y-2">
      <label htmlFor={fieldId} className="block text-sm font-medium text-zinc-200">
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={`w-full rounded-xl border bg-black/20 px-4 py-3 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:ring-2 ${
          error
            ? "border-rose-400/50 focus:border-rose-400 focus:ring-rose-400/15"
            : "border-white/10 focus:border-emerald-400/60 focus:ring-emerald-400/10"
        }`}
        {...props}
      />
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs text-rose-300">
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
