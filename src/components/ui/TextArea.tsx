import { useId, type ReactNode, type TextareaHTMLAttributes } from "react";
import { controlClass } from "./Field";

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; optionalLabel?: string; error?: ReactNode };

/** A labelled text box of several lines, with its error. */
export function TextArea({ label, optionalLabel, error, rows = 3, ...area }: Props) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label} {optionalLabel && <span className="font-normal text-muted">{optionalLabel}</span>}
      </label>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${controlClass(error)} h-auto resize-y py-3 leading-relaxed`}
        {...area}
      />
      {error && (
        <span id={`${id}-error`} className="text-[13px] font-semibold text-sale">
          {error}
        </span>
      )}
    </div>
  );
}
