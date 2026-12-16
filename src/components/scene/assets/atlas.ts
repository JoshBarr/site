import type { FrameSize } from "../vessels/shipBake";

// The build and streaming readers share these names. Plant files are
// relative to TREES_URL, which can point at a separate asset host.
export const wetlandAtlas = "/shrubs/wetland.bin";
export const shrubAtlas = "/shrubs/atlas.bin";

export function shipAtlas(id: string, size: FrameSize) {
  return `/ships/${id}-${size}.bin`;
}
