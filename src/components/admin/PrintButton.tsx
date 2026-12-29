"use client";

import type { ReactNode } from "react";
import { darkButton } from "./styles";

/** Opens the browser's print window. */
export function PrintButton({ children }: { children: ReactNode }) {
  return (
    <button type="button" onClick={() => window.print()} className={`${darkButton} print:hidden`}>
      {children}
    </button>
  );
}
