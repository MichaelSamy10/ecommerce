import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { controlClass } from "./Field";

type Props = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: ReactNode };

/** A labelled dropdown with its error. */
export function Select({ label, error, children, className = "", ...select }: Props) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-required
        className={`${controlClass(error)} cursor-pointer ${className}`}
        {...select}
      >
        {children}
      </select>
      {error && (
        <span id={`${id}-error`} role="alert" className="text-[13px] font-semibold text-sale">
          {error}
        </span>
      )}
    </div>
  );
}
