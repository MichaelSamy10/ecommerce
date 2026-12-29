import type { ReactNode } from "react";

/** The narrow page around the sign-in, sign-up and password forms (S-13 to S-16). */
export function AccountFrame({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[480px] flex-col gap-5 px-4 pb-12 pt-6 lg:pb-16 lg:pt-10">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-heading text-2xl font-semibold lg:text-[28px]">{title}</h1>
        {intro && <p className="m-0 text-[15px] leading-relaxed text-muted">{intro}</p>}
      </div>
      {children}
    </div>
  );
}
