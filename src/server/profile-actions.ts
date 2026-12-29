"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { checkPasswordChange, profileSchema } from "@/lib/account";
import { addressSchema, checkFields, type AddressField } from "@/lib/checkout";
import { hashPassword, verifyPassword } from "@/lib/password";
import { clearTries, takeTry } from "./attempts";
import { db } from "./db";
import { endOtherSessions, getCurrentUser } from "./session";

// My account (J-11, FR-020). Every action works only on the signed-in customer's own records.

/** signedOut: the session ended meanwhile, e.g. the password was changed on another device */
type Problem<F extends string> = { status: "invalid"; errors: Partial<Record<F, string>> } | { status: "signedOut" };

export async function saveProfile(input: Record<string, unknown>): Promise<{ status: "saved" } | Problem<"name" | "mobile">> {
  const user = await getCurrentUser();
  if (!user) return { status: "signedOut" };
  const checked = checkFields(profileSchema, input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  await db.user.update({ where: { id: user.id }, data: { ...checked.value, marketingOptIn: input.marketing === true } });
  refresh();
  return { status: "saved" };
}

export type ChangePasswordResult = { status: "saved" } | Problem<"current" | "password" | "confirm"> | { status: "paused"; minutes: number };

/** Changes the password and signs the customer's other browsers out. */
export async function changePassword(input: Record<string, unknown>): Promise<ChangePasswordResult> {
  const user = await getCurrentUser();
  if (!user) return { status: "signedOut" };
  const checked = checkPasswordChange(input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const minutes = await takeTry("password", user.id);
  if (minutes !== null) return { status: "paused", minutes };
  const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(checked.value.current, passwordHash))) return { status: "invalid", errors: { current: "wrongPassword" } };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(checked.value.password) } });
  await db.passwordReset.deleteMany({ where: { userId: user.id } });
  await endOtherSessions(user.id);
  await clearTries("password", user.id);
  return { status: "saved" };
}

const MAX_ADDRESSES = 20;
const idInput = z.number().int().positive();

/** One change at a time per customer, so there is always exactly one default address. */
async function change<T>(userId: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    const done = await fn(tx);
    const all = await tx.address.findMany({ where: { userId }, orderBy: { id: "asc" }, select: { id: true, isDefault: true } });
    if (all.length > 0 && !all.some((a) => a.isDefault)) await tx.address.update({ where: { id: all[0].id }, data: { isDefault: true } });
    return done;
  });
  refresh();
  return result;
}

export type SaveAddressResult = { status: "saved" } | Problem<AddressField> | { status: "full" };

/** Adds an address (id null) or changes one. The first address is the default. */
export async function saveAddress(id: number | null, input: Record<string, unknown>): Promise<SaveAddressResult> {
  const user = await getCurrentUser();
  if (!user) return { status: "signedOut" };
  const addressId = idInput.nullable().parse(id);
  const checked = checkFields(addressSchema, input);
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const { name, governorate, ...rest } = checked.value;
  const zone = await db.shippingZone.findUnique({ where: { code: governorate } });
  if (!zone?.isActive) return { status: "invalid", errors: { governorate: zone ? "noDelivery" : "required" } };
  const data = { ...rest, recipientName: name, governorateId: zone.id };
  const isDefault = input.isDefault === true;

  return change(user.id, async (tx) => {
    if (addressId === null && (await tx.address.count({ where: { userId: user.id } })) >= MAX_ADDRESSES) return { status: "full" };
    if (isDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    if (addressId === null) await tx.address.create({ data: { ...data, isDefault, userId: user.id } });
    else await tx.address.updateMany({ where: { id: addressId, userId: user.id }, data: { ...data, ...(isDefault && { isDefault }) } });
    return { status: "saved" };
  });
}

export async function deleteAddress(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return refresh();
  await change(user.id, (tx) => tx.address.deleteMany({ where: { id: idInput.parse(id), userId: user.id } }));
}

export async function setDefaultAddress(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return refresh();
  await change(user.id, async (tx) => {
    const own = await tx.address.findFirst({ where: { id: idInput.parse(id), userId: user.id }, select: { id: true } });
    if (!own) return;
    await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    await tx.address.update({ where: { id: own.id }, data: { isDefault: true } });
  });
}
