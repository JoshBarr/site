// Fetches and decodes terrain tiles off the main thread.
// Request: { id, url, buffer? } (the last tile’s storage, if available)
// Response: { id, heights: Uint8Array, ground: Uint8Array, roads: Uint8Array }
//   | { id, error: string }
//
import { decodeTerrain } from "./planes";

interface DecodeRequest {
  id: number;
  url: string;
  range?: { start: number; end: number };
  buffer?: ArrayBuffer;
  trace?: boolean;
}

let canvas: OffscreenCanvas | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;

// Only the fixed caster level uses pages. Keep its compressed blobs for
// re-reads until this cache's workers terminate.
const pages = new Map<string, Promise<Blob>>();

async function read(url: string) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }

  return response.blob();
}

async function raster(url: string, range: DecodeRequest["range"]) {
  if (!range) return read(url);
  let pending = pages.get(url);

  if (!pending) {
    pending = read(url).catch((error) => {
      pages.delete(url);
      throw error;
    });
    pages.set(url, pending);
  }

  const blob = await pending;

  if (range.start < 0 || range.end > blob.size || range.end <= range.start)
    throw Error("Invalid terrain page: " + url);

  return blob.slice(range.start, range.end, "image/webp");
}

async function decode({ url, range, buffer, trace }: DecodeRequest) {
  const start = trace ? performance.now() : 0;
  // Heights are split across bytes, so the image must arrive untouched:
  // no colour management, no premultiplication.
  const blob = await raster(url, range);
  const fetched = trace ? performance.now() : 0;

  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });

  const { width, height } = bitmap;

  if (!canvas || canvas.width !== width || canvas.height !== height) {
    canvas = new OffscreenCanvas(width, height);
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  }

  if (!ctx) throw new Error("no 2D canvas context");

  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const rgba = ctx.getImageData(0, 0, width, height).data;
  const { heights, ground, roads } = decodeTerrain(rgba, width, 4, buffer);

  const times = trace
    ? {
        transfer: fetched - start,
        decode: performance.now() - fetched,
        scratch: blob.size + rgba.byteLength,
      }
    : undefined;

  return { heights, ground, roads, times };
}

self.onmessage = async (event: MessageEvent<DecodeRequest>) => {
  const { id } = event.data;

  try {
    const result = await decode(event.data);
    self.postMessage({ id, ...result }, { transfer: [result.heights.buffer] });
  } catch (e) {
    self.postMessage({ id, error: String(e) });
  }
};
