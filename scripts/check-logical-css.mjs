#!/usr/bin/env node
/**
 * Fails when source uses physical left/right styling instead of logical properties
 * (handoff/CLAUDE.md: "Use logical CSS only ... Never left or right").
 * Usage: node scripts/check-logical-css.mjs
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = join(ROOT, "src");
const EXT = /\.(tsx?|css)$/;
// Files allowed to use physical properties, with the reason.
const ALLOW = new Set([
  "src/app/global-error.tsx", // no Tailwind available; centred text only
]);

const rules = [
  // Tailwind utilities in .tsx: ml-4, pr-2, left-0, -right-1, text-left, rounded-l, border-r-2, scroll-ml-4
  {
    files: /\.tsx?$/,
    re: /(?<![\w-])-?(?:[a-z-]+:)*(?:(?:m[lr]|p[lr]|scroll-[mp][lr]|left|right)-[\w./[\]%-]+|(?:rounded-[lr]|rounded-[tb][lr]|border-[lr])(?:-[\w./[\]%-]+)?|(?:text|float|clear)-(?:left|right))(?![\w-])/g,
    what: "Tailwind physical utility",
  },
  // Inline React styles: marginLeft, paddingRight, borderLeft…, and style={{ left: … }}
  { files: /\.tsx?$/, re: /\b(?:margin|padding|border|scrollMargin|scrollPadding)(?:Left|Right)\b/g, what: "physical inline style" },
  // Stylesheets: margin-left, padding-right, left: / right:
  { files: /\.css$/, re: /\b(?:margin|padding|border|scroll-margin|scroll-padding)-(?:left|right)\b|(?<![\w-])(?:left|right)\s*:/g, what: "physical CSS property" },
];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "generated") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (EXT.test(name)) yield p;
  }
}

const problems = [];
for (const file of walk(SRC)) {
  const rel = relative(ROOT, file).replaceAll("\\", "/");
  if (ALLOW.has(rel)) continue;
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, i) => {
    // Only look inside string literals / class lists and CSS, not prose in comments.
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const { files, re, what } of rules) {
      if (!files.test(file)) continue;
      for (const m of line.matchAll(re)) problems.push(`${rel}:${i + 1}  ${what}: "${m[0].trim()}"`);
    }
  });
}

if (problems.length) {
  console.error("Use logical properties (ms-/me-/ps-/pe-/start-/end-/text-start/text-end) instead:\n");
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("lint:rtl — no physical left/right styling found.");
