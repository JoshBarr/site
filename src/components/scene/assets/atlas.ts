import { inflate } from "./gzip";
import type { FrameSize } from "../vessels/shipBake";

// The build and streaming readers share these names. Plant files are
// relative to TREES_URL, which can point at a separate asset host.
export const wetlandAtlas = "/shrubs/wetland.bin";
export const shrubAtlas = "/shrubs/atlas.bin";
export const undergrowthAtlas = "/understorey/atlas.ktx2";

/** Unpack a lossless plant atlas of a known size. */
export async function loadPlantAtlas(
  url: string,
  bytes: number,
  signal?: AbortSignal
) {
  const response = await fetch(url, { signal });

  if (!response.ok) throw new Error(`Plant atlas ${url}: ${response.status}`);
  const atlas = new Uint8Array(await inflate(response));

  if (atlas.length !== bytes) throw new Error("Invalid plant atlas " + url);

  return atlas;
}

export function shipAtlas(id: string, size: FrameSize) {
  return `/ships/${id}-${size}.bin`;
}
