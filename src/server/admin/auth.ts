import "server-only";
import { getCurrentUser, type CurrentUser } from "../session";

/** The signed-in admin, or null for anyone else (FR-027). Checked in the database on every request. */
export async function getAdmin(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user?.role === "admin" ? user : null;
}

/** What an admin action answers. `error` is a code from the messages' admin.errors. */
export type AdminResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; /** error codes by field, for forms */ errors?: Record<string, string> };

/** For every admin action: runs it only for an admin. A page can stay open after its session ends. */
export async function asAdmin<R extends AdminResult<unknown>>(run: (admin: CurrentUser) => Promise<R>): Promise<R | { ok: false; error: string }> {
  const admin = await getAdmin();
  return admin ? run(admin) : { ok: false, error: "signedOut" };
}
