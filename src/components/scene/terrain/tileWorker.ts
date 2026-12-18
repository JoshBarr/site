// Fetches and decodes terrain tiles off the main thread.
// Request: { id, url, buffer? } (the last tile’s storage, if available)
// Response: { id, heights: Uint8Array, ground: Uint8Array, roads: Uint8Array }
//   | { id, error: string }
//
// heights is each sample's encoded height as it came, high byte then low:
// the GPU keeps them so, two bytes a sample (see TileCache's `texture`).
// ground interleaves relief (0..254, 127 level) and building cover (0 or 255).
// roads is each sample's distance from the nearest kerb, from the grey rows
// stacked under the heights on finer tiles (see ROAD_ZERO in build_tiles.py);
// 255, far from any, where a tile has none.

interface DecodeRequest {
  id: number;
  url: string;
  buffer?: ArrayBuffer;
  trace?: boolean;
}

let canvas: OffscreenCanvas | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;

async function decode({ url, buffer, trace }: DecodeRequest) {
  const start = trace ? performance.now() : 0;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }

  // Heights are split across bytes, so the image must arrive untouched:
  // no colour management, no premultiplication.
  const blob = await response.blob();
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
  // Square without streets, twice as tall with them.
  const samples = width * width;
  // All three views travel together. Overwrite every byte, including
  // the road distances when the previous tile had streets and this one doesn't.
  const bytes = samples * 5;
  const data = buffer?.byteLength === bytes ? buffer : new ArrayBuffer(bytes);
  const heights = new Uint8Array(data, 0, samples * 2);
  const ground = new Uint8Array(data, samples * 2, samples * 2);
  const roads = new Uint8Array(data, samples * 4, samples);

  for (let i = 0; i < samples; i++) {
    heights[i * 2] = rgba[i * 4];
    heights[i * 2 + 1] = rgba[i * 4 + 1];
    // B packs 7 bits of relief over a building bit.
    const b = rgba[i * 4 + 2];
    ground[i * 2] = (b >> 1) * 2;
    ground[i * 2 + 1] = (b & 1) * 255;
  }

  if (height >= width * 2) {
    for (let i = 0; i < samples; i++) roads[i] = rgba[(samples + i) * 4];
  } else {
    roads.fill(255);
  }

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
