import type { ReactNode } from "react";

/** A page's title, with its main action at the end. */
export function PageHead({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
      <h1 className="m-0 font-heading text-2xl font-semibold">{title}</h1>
      {action}
    </div>
  );
}
