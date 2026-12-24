import { describe, expect, it } from "vitest";
import { cleanTerm, foldText, isSearchable, searchWords, wordPattern } from "./search";

describe("search terms", () => {
  it("tidies what was typed and needs at least 2 characters (FR-006)", () => {
    expect(cleanTerm("  linen   shirt ")).toBe("linen shirt");
    expect(cleanTerm(["dress", "x"])).toBe("dress");
    expect(cleanTerm(undefined)).toBe("");
    expect(isSearchable("ف")).toBe(false);
    expect(isSearchable("كت")).toBe(true);
  });

  it("splits into lower-case words, every one of which must match", () => {
    expect(searchWords("Linen  SHIRT linen")).toEqual(["linen", "shirt"]);
  });

  it("treats Arabic spelling variants as the same", () => {
    expect(foldText("أحمر")).toBe(foldText("احمر"));
    expect(foldText("إسورة")).toBe("اسوره"); // إ → ا, ة → ه
    expect(foldText("فسـتان")).toBe("فستان"); // tatweel removed
    expect(foldText("فُستان")).toBe("فستان"); // diacritic removed
    expect(foldText("مستشفى")).toBe("مستشفي"); // ى → ي
  });

  it("matches Latin words from their start, Arabic anywhere", () => {
    const re = (w: string) => new RegExp(wordPattern(w));
    expect(re("men").test("men’s linen shirt")).toBe(true);
    expect(re("men").test("women")).toBe(false);
    expect(re("dress").test("dresses")).toBe(true);
    expect(re("shirt").test("kids t-shirts")).toBe(true);
    expect(re("فستان").test("الفستان")).toBe(true);
    expect(wordPattern("a+b")).toBe("(^|[^a-z0-9])a\\+b"); // typed symbols are matched literally
  });
});
