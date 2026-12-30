/**
 * Makes a photo smaller in the browser before it is sent: phone photos are often over 4 MB, more
 * than the server takes in one request. Throws when the browser can't read the file as a picture.
 */
export async function shrinkPhoto(file: File, maxSide = 1600): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, maxSide / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No canvas");
    // JPEG has no transparency: without this, clear areas turn black.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Empty photo"))), "image/jpeg", 0.85));
  } finally {
    picture.close();
  }
}
