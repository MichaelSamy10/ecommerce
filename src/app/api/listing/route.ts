import type { NextRequest } from "next/server";
import { parseListingQuery } from "@/lib/listing";
import { cleanTerm, isSearchable } from "@/lib/search";
import { getCategoryPath, getListing, type ListingScope } from "@/server/listing";

/**
 * GET /api/listing — the next results when a shopper changes filters, sort or page:
 * - a category (S-03): ?dept=women&cat=dresses&size=M&min=500
 * - a search (S-04):   ?q=linen&size=M
 * Returns both languages, so it doesn't need the locale.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  let scope: ListingScope;

  if (params.has("q")) {
    const term = cleanTerm(params.get("q"));
    if (!isSearchable(term)) return Response.json({ error: "term_too_short" }, { status: 400 });
    scope = { kind: "search", term };
  } else {
    const path = await getCategoryPath(params.get("dept") ?? "", params.get("cat") ?? undefined);
    if (!path) return Response.json({ error: "not_found" }, { status: 404 });
    scope = { kind: "category", path };
  }

  const listing = await getListing(scope, parseListingQuery(params));
  return Response.json(listing, { headers: { "Cache-Control": "private, max-age=60" } });
}
