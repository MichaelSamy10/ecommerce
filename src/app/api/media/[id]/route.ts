import type { NextRequest } from "next/server";
import { getAdmin } from "@/server/admin/auth";
import { db } from "@/server/db";

/** An uploaded photo (J-18). Product photos are for everyone; a return's photos only for admins. */
export async function GET(_: NextRequest, { params }: RouteContext<"/api/media/[id]">) {
  const { id } = await params;
  const photo = /^[0-9a-f-]{36}$/.test(id) ? await db.media.findUnique({ where: { id } }) : null;
  const isPrivate = photo?.returnId != null;
  if (!photo || (isPrivate && !(await getAdmin()))) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(photo.data, {
    headers: {
      "Content-Type": photo.type,
      // An address never changes its picture, so browsers and Vercel's network can keep it.
      "Cache-Control": isPrivate ? "private, no-store" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
