/**
 * Search terms (FR-006): the rules shared by the search page, the API route and the database
 * query, so the same text always means the same search.
 */

export const MIN_TERM_LENGTH = 2;
const MAX_TERM_LENGTH = 100;
const MAX_WORDS = 5;

/**
 * Arabic spellings treated as the same letter, so "أحمر" finds "احمر" and "فستان" finds "فسـتان".
 * FOLD_FROM[i] becomes FOLD_TO[i]; characters past FOLD_TO's length are removed (tatweel and
 * diacritics). Same contract as SQL translate(), which the database query uses.
 */
export const FOLD_FROM = "أإآٱىة" + "ـ" + "\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652";
export const FOLD_TO = "ااااي" + "ه";

/** What the shopper typed, tidied: trimmed, single spaces, at most 100 characters. */
export function cleanTerm(raw: string | string[] | null | undefined): string {
  const value = Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "");
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_TERM_LENGTH);
}

export const isSearchable = (term: string) => term.length >= MIN_TERM_LENGTH;

/** Lower case with the Arabic letter variants folded (see FOLD_FROM). */
export function foldText(text: string): string {
  let out = "";
  for (const ch of text.toLowerCase()) {
    const i = FOLD_FROM.indexOf(ch);
    if (i === -1) out += ch;
    else if (i < FOLD_TO.length) out += FOLD_TO[i];
  }
  return out;
}

/** The words to match: every one must appear (in any order) for a product to match. */
export function searchWords(term: string): string[] {
  return [...new Set(foldText(term).split(" ").filter(Boolean))].slice(0, MAX_WORDS);
}

/**
 * Database regex for one word. Latin words must start a word, so "men" finds "Men’s shirt" but
 * not "Women", and "dress" still finds "dresses". Arabic words match anywhere, because Arabic
 * attaches prefixes such as "ال" and "و" to the word.
 */
export function wordPattern(word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return /^[a-z0-9]/.test(word) ? `(^|[^a-z0-9])${escaped}` : escaped;
}
