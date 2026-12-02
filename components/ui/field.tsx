import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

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
      <label
        htmlFor={fieldId}
        className="block text-xs font-semibold text-ledger-secondary"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={fieldId}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
          }
          className={`min-h-[48px] w-full rounded-xl border bg-ledger-recessed px-3.5 text-base text-ledger-ink outline-none transition placeholder:text-ledger-muted focus:border-[1.5px] focus:border-ledger-forest focus:bg-ledger-surface ${
            error ? "border-ledger-crimson bg-ledger-surface" : "border-ledger-border"
          } ${inputClassName}`}
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs font-medium text-ledger-crimson">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-xs text-ledger-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextareaField({
  label,
  error,
  hint,
  id,
  className = "",
  ...props
}: TextareaFieldProps) {
  const fieldId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={fieldId}
        className="block text-xs font-semibold text-ledger-secondary"
      >
        {label}
      </label>
      <textarea
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
        }
        className={`min-h-[96px] w-full rounded-xl border bg-ledger-recessed p-3.5 text-base text-ledger-ink outline-none transition placeholder:text-ledger-muted focus:border-[1.5px] focus:border-ledger-forest focus:bg-ledger-surface ${
          error ? "border-ledger-crimson bg-ledger-surface" : "border-ledger-border"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs font-medium text-ledger-crimson">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-xs text-ledger-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  children: ReactNode;
}

export function SelectField({
  label,
  error,
  id,
  className = "",
  children,
  ...props
}: SelectFieldProps) {
  const fieldId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={fieldId}
        className="block text-xs font-semibold text-ledger-secondary"
      >
        {label}
      </label>
      <select
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={`min-h-[48px] w-full rounded-xl border bg-ledger-recessed px-3.5 text-base text-ledger-ink outline-none transition focus:border-[1.5px] focus:border-ledger-forest focus:bg-ledger-surface ${
          error ? "border-ledger-crimson bg-ledger-surface" : "border-ledger-border"
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs font-medium text-ledger-crimson">
          {error}
        </p>
      ) : null}
    </div>
  );
}
