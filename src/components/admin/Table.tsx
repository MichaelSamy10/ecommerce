import type { ReactNode } from "react";

/** A table of the admin panel. On a narrow screen it scrolls sideways inside its card. */
export function Table({ label, head, children }: { label: string; head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-card bg-surface" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full border-collapse text-sm [&_td]:border-t [&_td]:border-line-soft [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle [&_tbody_tr:hover]:bg-ground/60">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className="whitespace-nowrap px-4 py-3 text-start text-[13px] font-semibold text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Shown in place of a table with nothing in it. */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-card bg-surface p-6 text-[15px]">
      <p className="m-0">{children}</p>
      {action}
    </div>
  );
}
