// Where long grass can't be, so its tufts needn't be planted there and drawn
// as nothing: in the bush and across most of the town. The GPU has the last
// word on what grows where (./tufts.ts); this only has to be sure of its noes.

/** Nowhere in reach; only up a steep bank; or anywhere. */
export const NONE = 0;
export const BANKS = 1;
export const OPEN = 2;

/** Forest or town this thick leaves no grass, however its edge wobbles. */
const THICK = 0.8;

/** The wobble, in the map's 23 m pixels, and one more for its filtering. */
const WOBBLE = 3;

/** Built up this much round about, only the banks aren't mown (MOWN in
 * terrain/surface.ts). It's the share over a block of pixels. */
const TOWN = 0.45;
const ROUND = 16;

/**
 * One of the above for each pixel of the land cover map, from its forest
 * (red) and town (blue).
 */
export function longGrass(rgba: Uint8ClampedArray, width: number) {
  const height = rgba.length / 4 / width;
  const bare = new Uint8Array(width * height);

  for (let i = 0; i < bare.length; i++)
    if (Math.max(rgba[i * 4], rgba[i * 4 + 2]) < THICK * 255) bare[i] = 1;

  // Anywhere within the wobble of open ground could be open ground.
  const reach = widen(widen(bare, width, 1), width, width);

  // Blocks of the town's share, and the least of those the GPU blends.
  const across = Math.ceil(width / ROUND);
  const down = Math.ceil(height / ROUND);
  const built = new Float32Array(across * down);

  for (let i = 0; i < bare.length; i++)
    built[
      Math.floor(Math.floor(i / width) / ROUND) * across +
        Math.floor((i % width) / ROUND)
    ] += rgba[i * 4 + 2] / 255 / ROUND ** 2;

  const least = built.map((_, i) => {
    const [x, y] = [i % across, Math.floor(i / across)];
    let low = 1;

    for (let v = Math.max(y - 1, 0); v <= Math.min(y + 1, down - 1); v++)
      for (let u = Math.max(x - 1, 0); u <= Math.min(x + 1, across - 1); u++)
        low = Math.min(low, built[v * across + u]);

    return low;
  });

  return reach.map((open, i) => {
    if (!open) return NONE;

    const block =
      Math.floor(Math.floor(i / width) / ROUND) * across +
      Math.floor((i % width) / ROUND);

    return least[block] < TOWN ? OPEN : BANKS;
  });
}

/** Spreads what's marked by the wobble, along rows (1) or columns (width). */
function widen(marked: Uint8Array, width: number, step: number) {
  const out = marked.slice();

  for (let i = 0; i < marked.length; i++) {
    if (!marked[i]) continue;

    for (let k = -WOBBLE; k <= WOBBLE; k++) {
      const at = i + k * step;

      if (at < 0 || at >= marked.length) continue;

      if (step === 1 && Math.floor(at / width) !== Math.floor(i / width))
        continue;
      out[at] = 1;
    }
  }

  return out;
}
