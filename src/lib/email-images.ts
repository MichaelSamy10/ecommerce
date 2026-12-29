/**
 * The address of a product image for use in an email. Emails need full addresses, and Gmail and
 * Outlook don't show SVG, so SVG images point to their PNG copies (made by `npm run email:images`).
 * "/images/products/kids-tee-yellow.svg" → "https://…/images/email/products/kids-tee-yellow.png"
 */
export function emailImageUrl(url: string, site: URL | string): string {
  const png = url.replace(/^\/images\/products\/([^/]+)\.svg$/, "/images/email/products/$1.png");
  return new URL(png, site).toString();
}
