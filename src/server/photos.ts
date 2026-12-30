import "server-only";
import sharp from "sharp";
import { MAX_PHOTO_BYTES } from "@/lib/returns";

/**
 * Turns an uploaded file into a WebP of at most 1600 px. Null if it is too big or isn't a JPG, PNG
 * or WebP picture. What the camera wrote into the file, such as the place, is left out.
 */
export async function readPhoto(file: File): Promise<{ data: Uint8Array<ArrayBuffer>; type: string } | null> {
  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) return null;
  try {
    const picture = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 });
    const { format } = await picture.metadata();
    if (format !== "jpeg" && format !== "png" && format !== "webp") return null;
    const data = await picture.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    return { data: new Uint8Array(data), type: "image/webp" };
  } catch {
    return null;
  }
}
