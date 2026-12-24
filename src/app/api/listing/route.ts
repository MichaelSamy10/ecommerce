import type { NextRequest } from "next/server";
import { parseListingQuery } from "@/lib/listing";
import { getCategoryPath, getListing } from "@/server/listing";

/**
 * GET /api/listing?dept=women&cat=dresses&size=M&min=500 — the next page of results when a
 * shopper changes filters, sort or page on a category page (S-03). Returns both languages,
 * so it doesn't need the locale.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const dept = params.get("dept") ?? "";
  const cat = params.get("cat") ?? undefined;

  const path = await getCategoryPath(dept, cat);
  if (!path) return Response.json({ error: "not_found" }, { status: 404 });

  const listing = await getListing(path, parseListingQuery(params));
  return Response.json(listing, { headers: { "Cache-Control": "private, max-age=60" } });
}
