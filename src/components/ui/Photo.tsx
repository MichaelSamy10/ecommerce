import Image, { type ImageProps } from "next/image";

/**
 * Product and banner photos. Real photos go through next/image (WebP, sized per screen, lazy
 * below the fold, NFR-002). The sample SVG illustrations are served as-is.
 */
export function Photo({ src, alt, ...props }: ImageProps & { src: string }) {
  return <Image src={src} alt={alt} unoptimized={src.endsWith(".svg")} {...props} />;
}
