/** Values read from an address's query string. */
export type Search = Record<string, string | string[] | undefined>;

/** One value, "" if it is missing or not one of `allowed`. */
export function one(value: string | string[] | undefined, allowed?: readonly string[]): string {
  const v = typeof value === "string" ? value.trim() : "";
  return allowed && !allowed.includes(v) ? "" : v;
}

export const pageNumber = (value: string | string[] | undefined): number => (/^[1-9]\d{0,3}$/.test(one(value)) ? Number(value) : 1);
