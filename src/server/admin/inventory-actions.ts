"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { parseStock } from "@/lib/product-form";
import { db } from "../db";
import { asAdmin, type AdminResult } from "./auth";

const inputSchema = z.object({ id: z.number().int().positive(), stock: z.string().max(20), before: z.number().int() });

/**
 * Sets how many of one colour and size are on the shelf (S-30, FR-029). `before` is the number the
 * admin saw: if an order shipped meanwhile nothing is saved, and the page shows the new number.
 */
export async function setStock(input: { id: number; stock: string; before: number }): Promise<AdminResult> {
  return asAdmin(async () => {
    const { id, stock, before } = inputSchema.parse(input);
    const units = parseStock(stock);
    if (units === null) return { ok: false, error: "stock" };
    const { count } = await db.variant.updateMany({ where: { id, stockOnHand: before }, data: { stockOnHand: units } });
    if (count === 0) {
      refresh();
      return { ok: false, error: "stockChanged" };
    }
    updateTag("products");
    refresh();
    return { ok: true };
  });
}
