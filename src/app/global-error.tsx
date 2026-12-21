"use client";

import Link from "next/link";

/**
 * Last-resort error page when the root layout itself fails, so translations and fonts may be
 * unavailable. Kept bilingual and self-contained on purpose.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" dir="ltr">
      <body style={{ margin: 0, background: "#F7F3EE", color: "#1C1B19", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 520, margin: "0 auto", padding: "64px 20px", textAlign: "center" }}>
          <h1 style={{ fontSize: 24 }}>Something went wrong on our side</h1>
          <p lang="ar" dir="rtl" style={{ color: "#5A544C" }}>
            حصلت مشكلة عندنا
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ height: 52, padding: "0 28px", border: 0, borderRadius: 12, background: "#1C1B19", color: "#fff", fontSize: 16, fontWeight: 600 }}
          >
            Try again · <span lang="ar">حاول مرة تانية</span>
          </button>
          <p>
            <Link href="/" style={{ color: "#0E5A52" }}>
              Go to home · <span lang="ar">الذهاب للرئيسية</span>
            </Link>
          </p>
        </main>
      </body>
    </html>
  );
}
