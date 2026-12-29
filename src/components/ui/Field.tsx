import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export const controlClass = (error?: unknown) =>
  `h-12 w-full rounded-control border bg-surface px-3.5 text-[15px] text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 ${
    error ? "border-sale" : "border-field"
  }`;

export type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  /** "(optional)", for fields that can be left empty */
  optionalLabel?: string;
  /** the message, already translated */
  error?: ReactNode;
  /** a button inside the field, at its end */
  end?: ReactNode;
};

/** A labelled text field with its hint or error, read out by screen readers. */
export function Field({ label, hint, optionalLabel, error, end, className = "", ...input }: FieldProps) {
  const id = useId();
  const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label} {optionalLabel && <span className="font-normal text-muted">{optionalLabel}</span>}
      </label>
      {/* Takes the field's own direction, so in Arabic the end button doesn't cover what is typed. */}
      <div className="relative" dir={input.dir}>
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          aria-required={optionalLabel ? undefined : true}
          className={`${controlClass(error)} ${className}`}
          {...input}
        />
        {end}
      </div>
      {hint && !error && (
        <span id={`${id}-hint`} className="text-[13px] text-muted">
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="text-[13px] font-semibold text-sale">
          {error}
        </span>
      )}
    </div>
  );
}
