import { notFound } from "next/navigation";

/** Any unknown path under /ar or /en renders the localized 404 page (FR-036). */
export default function CatchAll() {
  notFound();
}
