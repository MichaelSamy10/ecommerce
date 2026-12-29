"use client";

import { useSyncExternalStore } from "react";

let message: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: string | null) {
  message = next;
  listeners.forEach((l) => l());
}

/** Shows a short message for 5 seconds. It stays on screen while the page behind it changes. */
export function showToast(text: string) {
  clearTimeout(timer);
  set(text);
  timer = setTimeout(() => set(null), 5000);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Once, in the layout. Always in the page, so screen readers announce each message. */
export function Toaster() {
  const text = useSyncExternalStore(subscribe, () => message, () => null);
  return (
    <div aria-live="polite" data-testid="toast" className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center">
      {text && <p className="m-0 rounded-control bg-ink px-5 py-3.5 text-sm font-semibold text-white shadow-lg">{text}</p>}
    </div>
  );
}
