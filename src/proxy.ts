import createMiddleware from "next-intl/middleware";
import { NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);
const LOCALE_COOKIE = "NEXT_LOCALE";

export default function proxy(request: NextRequest) {
  // J-01: open in the saved language, or English if none is saved. The browser's
  // Accept-Language is deliberately ignored so a first visit always lands in English.
  if (!request.cookies.has(LOCALE_COOKIE)) {
    const headers = new Headers(request.headers);
    headers.delete("accept-language");
    return intl(new NextRequest(request, { headers }));
  }
  return intl(request);
}

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
