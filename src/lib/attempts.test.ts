import { describe, expect, it } from "vitest";
import { countTry, type Attempts } from "./attempts";

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 29, 12, 0) + minutes * 60_000);
const none: Attempts = { tries: [], pausedUntil: null };

/** Tries at these minutes, all of them allowed. */
function after(...minutes: number[]): Attempts {
  return minutes.reduce((state, m) => {
    const r = countTry(state, at(m));
    if (!r.allowed) throw new Error(`paused at ${m}`);
    return r.next;
  }, none);
}

describe("pausing sign-in (FR-018)", () => {
  it("allows 5 tries, then pauses for 15 minutes from the fifth", () => {
    const state = after(0, 1, 2, 3, 4);
    expect(countTry(state, at(4.5))).toEqual({ allowed: false, minutes: 15 });
    expect(countTry(state, at(18.5))).toEqual({ allowed: false, minutes: 1 });
    expect(countTry(state, at(19)).allowed).toBe(true);
  });

  it("starts counting again after a pause", () => {
    const r = countTry(after(0, 1, 2, 3, 4), at(20));
    expect(r).toEqual({ allowed: true, next: { tries: [at(20)], pausedUntil: null } });
  });

  it("forgets tries older than 15 minutes", () => {
    expect(after(0, 1, 2, 3, 16).pausedUntil).toBeNull();
    expect(after(0, 5, 6, 7, 14).pausedUntil).toEqual(at(29));
  });
});
