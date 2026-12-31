import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { normaliseMobile } from "@/lib/checkout";
import type { Localized } from "../catalog";
import { db } from "../db";
import { orderAddressLines, type AddressSnapshot } from "../orders";
import type { Locale } from "@/i18n/routing";
import { adminOrderRow, ORDER_ROW, type AdminOrderRow } from "./orders";
import { ADMIN_PAGE_SIZE } from "./products";

/**
 * A customer is a shopper account, or a guest: every guest order with the same email.
 * Guest orders made with the email of an account count as that account's.
 * Card orders still waiting for payment don't count; cancelled orders count as orders, not as money spent.
 */
export type CustomerKind = "account" | "guest";
export const CUSTOMER_TABS = ["account", "guest"] as const;

export type AdminCustomerRow = {
  /** For the link: the account id, or "o" + one of the customer's order numbers (see customerOfOrder) */
  ref: string;
  kind: CustomerKind;
  name: string;
  email: string;
  mobile: string;
  orders: number;
  spent: number;
  lastOrder: Date | null;
};

type Raw = { kind: CustomerKind; ref: string; name: string; email: string; mobile: string; orders: bigint; spent: bigint; last_order: Date | null; since: Date };

/** "50%_off" → "%50\%\_off%", so the typed text is matched as it is. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function customersSql(q: string): Prisma.Sql {
  const text = like(q);
  const mobile = normaliseMobile(q);
  const byMobile = /^\d{4,}$/.test(mobile) ? like(mobile) : null;
  // An order matches the search by its name, email or mobile.
  const orderMatches = q
    ? Prisma.sql`(o.contact_name ILIKE ${text} OR o.email ILIKE ${text}${byMobile ? Prisma.sql` OR o.mobile LIKE ${byMobile}` : Prisma.empty})`
    : Prisma.sql`TRUE`;
  const userMatches = q
    ? Prisma.sql`(u.name ILIKE ${text} OR u.email ILIKE ${text}${byMobile ? Prisma.sql` OR u.mobile LIKE ${byMobile}` : Prisma.empty})`
    : Prisma.sql`TRUE`;
  return Prisma.sql`
    WITH counted AS (SELECT * FROM orders WHERE status <> 'payment_pending'),
    accounts AS (
      SELECT 'account'::text AS kind, u.id AS ref, u.name, u.email, u.mobile, u.created_at AS since,
        COUNT(o.id) AS orders,
        COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0) AS spent,
        MAX(COALESCE(o.placed_at, o.created_at)) AS last_order
      FROM users u
      LEFT JOIN counted o ON o.user_id = u.id OR (o.user_id IS NULL AND lower(o.email) = lower(u.email))
      WHERE u.role = 'customer' AND u.status = 'active'
      GROUP BY u.id
      HAVING ${userMatches} OR bool_or(${orderMatches})
    ),
    guests AS (
      SELECT 'guest'::text AS kind, 'o' || MIN(o.number)::text AS ref,
        (array_agg(o.contact_name ORDER BY o.id DESC))[1] AS name,
        (array_agg(o.email ORDER BY o.id DESC))[1] AS email,
        (array_agg(o.mobile ORDER BY o.id DESC))[1] AS mobile,
        MIN(o.created_at) AS since,
        COUNT(*) AS orders,
        COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0) AS spent,
        MAX(COALESCE(o.placed_at, o.created_at)) AS last_order
      FROM counted o
      WHERE o.user_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM users u WHERE lower(u.email) = lower(o.email) AND u.role = 'customer' AND u.status = 'active')
      GROUP BY lower(o.email)
      HAVING bool_or(${orderMatches})
    )
    SELECT * FROM accounts UNION ALL SELECT * FROM guests`;
}

/** Customers for the list (S-34): the latest buyers first, searched by name, email or mobile. */
export async function listCustomers(f: { q: string; kind: CustomerKind | null; page: number }): Promise<{ rows: AdminCustomerRow[]; pages: number; counts: Record<CustomerKind, number> }> {
  const all = customersSql(f.q);
  const kind = f.kind ? Prisma.sql`WHERE kind = ${f.kind}` : Prisma.empty;
  const [groups, raws] = await Promise.all([
    db.$queryRaw<{ kind: CustomerKind; n: bigint }[]>`SELECT kind, COUNT(*) AS n FROM (${all}) c GROUP BY kind`,
    db.$queryRaw<Raw[]>`SELECT * FROM (${all}) c ${kind} ORDER BY last_order DESC NULLS LAST, since DESC, ref LIMIT ${ADMIN_PAGE_SIZE} OFFSET ${(f.page - 1) * ADMIN_PAGE_SIZE}`,
  ]);
  const counts = { account: 0, guest: 0 };
  for (const g of groups) counts[g.kind] = Number(g.n);
  const total = f.kind ? counts[f.kind] : counts.account + counts.guest;
  return {
    rows: raws.map((r) => ({ ref: r.ref, kind: r.kind, name: r.name, email: r.email, mobile: r.mobile, orders: Number(r.orders), spent: Number(r.spent), lastOrder: r.last_order })),
    pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    counts,
  };
}

export type AdminCustomer = {
  kind: CustomerKind;
  name: string;
  email: string;
  mobile: string;
  /** Accounts: when they signed up. Guests: their first order */
  since: Date;
  language: Locale;
  marketing: boolean;
  /** Accounts: saved addresses, default first. Guests: the addresses their orders went to, latest first */
  addresses: { name: string; mobile: string; lines: string[]; isDefault: boolean }[];
  orders: AdminOrderRow[];
  spent: number;
};

const MAX_GUEST_ADDRESSES = 5;
const notWaiting = { status: { not: "payment_pending" as const } };

/** The link to the customer of an order (S-32 → S-34). */
export const customerOfOrder = (number: number) => `o${number}`;

/** One customer (S-34) by the `ref` of the list or `customerOfOrder`, or null. */
export async function getAdminCustomer(ref: string, locale: Locale): Promise<AdminCustomer | null> {
  const byOrder = /^o(\d{1,9})$/.exec(ref);
  if (byOrder) {
    // The customer of that order: its account, the account with its email, or the guest with its email.
    const first = await db.order.findUnique({ where: { number: Number(byOrder[1]) }, select: { email: true, user: { select: { id: true, role: true, status: true } } } });
    if (!first) return null;
    if (first.user?.role === "customer" && first.user.status === "active") return getAccount(first.user.id, locale);
    if (first.user) return null;
    const account = await accountByEmail(first.email);
    if (account) return getAccount(account, locale);
    const orders = await db.order.findMany({
      where: { userId: null, email: { equals: first.email, mode: "insensitive" }, ...notWaiting },
      orderBy: { id: "desc" },
      select: { ...ORDER_ROW.select, mobile: true, email: true, language: true, addressSnapshot: true },
    });
    if (orders.length === 0) return null;
    const latest = orders[0];
    const seen = new Set<string>();
    const addresses: AdminCustomer["addresses"] = [];
    for (const o of orders) {
      const a = o.addressSnapshot as AddressSnapshot;
      const lines = orderAddressLines(a, locale);
      const key = [a.name, a.mobile, ...lines].join("|");
      if (seen.has(key) || addresses.length >= MAX_GUEST_ADDRESSES) continue;
      seen.add(key);
      addresses.push({ name: a.name, mobile: a.mobile, lines, isDefault: false });
    }
    return {
      kind: "guest",
      name: latest.contactName,
      email: latest.email,
      mobile: latest.mobile,
      since: orders[orders.length - 1].createdAt,
      language: latest.language,
      marketing: false,
      addresses,
      orders: orders.map(adminOrderRow),
      spent: spentOf(orders),
    };
  }
  if (!/^[0-9a-f-]{36}$/i.test(ref)) return null;
  const user = await db.user.findFirst({ where: { id: ref, role: "customer", status: "active" }, select: { id: true } });
  return user ? getAccount(user.id, locale) : null;
}

async function accountByEmail(email: string): Promise<string | null> {
  const u = await db.user.findFirst({ where: { email: { equals: email, mode: "insensitive" }, role: "customer", status: "active" }, select: { id: true } });
  return u?.id ?? null;
}

async function getAccount(id: string, locale: Locale): Promise<AdminCustomer | null> {
  const user = await db.user.findUnique({
    where: { id },
    select: {
      name: true, email: true, mobile: true, createdAt: true, language: true, marketingOptIn: true,
      addresses: { orderBy: [{ isDefault: "desc" }, { id: "desc" }], include: { governorate: { select: { governorateAr: true, governorateEn: true } } } },
    },
  });
  if (!user) return null;
  const orders = await db.order.findMany({
    where: { OR: [{ userId: id }, { userId: null, email: { equals: user.email, mode: "insensitive" } }], ...notWaiting },
    orderBy: { id: "desc" },
    select: ORDER_ROW.select,
  });
  return {
    kind: "account",
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    since: user.createdAt,
    language: user.language,
    marketing: user.marketingOptIn,
    addresses: user.addresses.map((a) => {
      const governorate: Localized = { ar: a.governorate.governorateAr, en: a.governorate.governorateEn };
      return {
        name: a.recipientName,
        mobile: a.mobile,
        lines: orderAddressLines({ name: a.recipientName, mobile: a.mobile, governorate, city: a.city, street: a.street, building: a.building, floor: a.floor, apartment: a.apartment, notes: a.notes }, locale),
        isDefault: a.isDefault,
      };
    }),
    orders: orders.map(adminOrderRow),
    spent: spentOf(orders),
  };
}

const spentOf = (orders: { status: string; total: number }[]) => orders.reduce((n, o) => (o.status === "cancelled" ? n : n + o.total), 0);
