"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";

/**
 * Next keeps a page in memory, hidden, after leaving it, with everything typed in it. Inside this,
 * a form starts empty again the next time the page is opened.
 */
export function Fresh({ children }: { children: ReactNode }) {
  const [visit, setVisit] = useState(0);
  // The clean-up runs when the page is hidden.
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
