import { AlertCircle } from "lucide-react";
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  labelAction?: ReactNode;
  error?: string;
  hint?: string;
  inputClassName?: string;
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
}

export function Field({
  label,
  labelAction,
  error,
  hint,
  id,
  inputClassName = "",
  leadingIcon,
  trailing,
  ...props
}: FieldProps) {
  const fieldId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={fieldId}
          className="block text-[13px] font-semibold tracking-tight text-ledger-ink/90"
        >
          {label}
        </label>
        {labelAction}
      </div>
      <div className="group relative flex items-center">
        {leadingIcon ? (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-150 ${
              error
                ? "text-ledger-crimson"
                : "text-ledger-muted group-focus-within:text-ledger-accentInk"
            }`}
          >
            {leadingIcon}
          </span>
        ) : null}
        <input
          id={fieldId}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
          }
          className={`min-h-[48px] w-full rounded-2xl border bg-ledger-recessed/70 text-base text-ledger-ink outline-none transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface focus:ring-4 focus:ring-ledger-ringFocus ${
            leadingIcon ? "pl-11 pr-3.5" : "px-3.5"
          } ${
            error
              ? "border-ledger-crimson bg-ledger-surface focus:border-ledger-crimson focus:ring-ledger-crimson/20"
              : "border-ledger-border hover:border-ledger-muted/50"
          } ${inputClassName}`}
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p
          id={`${fieldId}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium text-ledger-crimson"
        >
          <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-xs text-ledger-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface TextareaFieldProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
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
        className="block text-xs font-semibold tracking-tight text-ledger-secondary"
      >
        {label}
      </label>
      <textarea
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
        }
        className={`min-h-[96px] w-full rounded-2xl border bg-ledger-recessed/70 p-3.5 text-base text-ledger-ink outline-none transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface focus:ring-4 focus:ring-ledger-ringFocus ${
          error
            ? "border-ledger-crimson bg-ledger-surface focus:border-ledger-crimson focus:ring-ledger-crimson/20"
            : "border-ledger-border hover:border-ledger-muted/50"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p
          id={`${fieldId}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium text-ledger-crimson"
        >
          <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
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
        className="block text-xs font-semibold tracking-tight text-ledger-secondary"
      >
        {label}
      </label>
      <select
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={`min-h-[48px] w-full rounded-2xl border bg-ledger-recessed/70 px-3.5 text-base text-ledger-ink outline-none transition-[border-color,background-color,box-shadow] duration-150 focus:border-ledger-forest focus:bg-ledger-surface focus:ring-4 focus:ring-ledger-ringFocus ${
          error
            ? "border-ledger-crimson bg-ledger-surface focus:border-ledger-crimson focus:ring-ledger-crimson/20"
            : "border-ledger-border hover:border-ledger-muted/50"
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p
          id={`${fieldId}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium text-ledger-crimson"
        >
          <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
