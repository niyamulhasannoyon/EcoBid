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
        className="block text-xs font-medium text-[#A1A1AA]"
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
          className={`min-h-[48px] w-full rounded-xl border bg-[#1A1A1F] px-3.5 text-base text-[#FAFAFA] outline-none transition placeholder:text-zinc-500 focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 ${
            error ? "border-[#F43F5E]" : "border-[#27272A]"
          } ${inputClassName}`}
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs text-[#F43F5E]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-xs text-[#A1A1AA]">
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
        className="block text-xs font-medium text-[#A1A1AA]"
      >
        {label}
      </label>
      <textarea
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
        }
        className={`min-h-[96px] w-full rounded-xl border bg-[#1A1A1F] p-3.5 text-base text-[#FAFAFA] outline-none transition placeholder:text-zinc-500 focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 ${
          error ? "border-[#F43F5E]" : "border-[#27272A]"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs text-[#F43F5E]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-xs text-[#A1A1AA]">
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
        className="block text-xs font-medium text-[#A1A1AA]"
      >
        {label}
      </label>
      <select
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={`min-h-[48px] w-full rounded-xl border bg-[#1A1A1F] px-3.5 text-base text-[#FAFAFA] outline-none transition focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 ${
          error ? "border-[#F43F5E]" : "border-[#27272A]"
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs text-[#F43F5E]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
