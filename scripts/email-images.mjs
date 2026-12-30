#!/usr/bin/env node
/**
 * Makes PNG copies of the SVG product images for emails: Gmail and Outlook don't show SVG.
 * Writes public/images/email/products/<name>.png, 144px wide (shown at 72px, sharp on 2x screens).
 * Run after adding SVG product images: npm run email:images
 */
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const from = join(ROOT, "public/images/products");
const to = join(ROOT, "public/images/email/products");
mkdirSync(to, { recursive: true });

const svgs = readdirSync(from).filter((f) => f.endsWith(".svg"));
for (const file of svgs) {
  await sharp(join(from, file), { density: 144 })
    .resize({ width: 144 })
    .png({ compressionLevel: 9, palette: true })
    .toFile(join(to, file.replace(/\.svg$/, ".png")));
}
console.log(`email:images — ${svgs.length} PNGs in public/images/email/products`);
