/**
 * lib/imageProcessor.ts
 * Client-side image compression pipeline:
 * File → Canvas → WebP blob at max 1600px wide, quality 0.8
 * This keeps uploads instant even on hotel WiFi.
 */

export interface ProcessedImage {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
}

const MAX_WIDTH = 1600;
const QUALITY = 0.8;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export async function processImage(file: File): Promise<ProcessedImage> {
  const img = await loadImage(file);

  // Calculate target dimensions preserving aspect ratio
  let { width, height } = img;
  if (width > MAX_WIDTH) {
    height = Math.round((height * MAX_WIDTH) / width);
    width = MAX_WIDTH;
  }

  // Draw to off-screen canvas
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.drawImage(img, 0, 0, width, height);
  URL.revokeObjectURL(img.src);

  // Encode as WebP
  const dataUrl = canvas.toDataURL("image/webp", QUALITY);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Canvas toBlob failed"));
      },
      "image/webp",
      QUALITY
    );
  });

  return {
    blob,
    dataUrl,
    width,
    height,
    sizeKb: Math.round(blob.size / 1024),
  };
}
