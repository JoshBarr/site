// Wrap the virtual addresses at each level. A receiver picks a page at
// least 1/RADIUS of its distance to the eye across, so even looking in
// opposite directions the visible cells fit without aliasing.
export const RADIUS = 11;
export const SIDE = 32;

const mode = new URLSearchParams(globalThis.location?.search).get("vsm");
export const WORLD = mode === "world";
export const SPLIT = WORLD || mode === "split";
export const FULL = SPLIT || mode === "full";

export const CAPACITY = FULL ? 1280 : 768;
export const LEVELS = 12;
export const COUNT = SIDE * SIDE * (LEVELS + Number(FULL));
export const PAGE = 128;
export const INNER = PAGE - 2;
export const BASE = 8;
export const REACH = 65536;
export const TRIANGLES = 64;
export const BLOCK = (TRIANGLES * 3) / 2;
export const MAX_TILES = 4096;
export const MAX_PAIRS = 1 << 19;

// The shader addresses positions in words and indices in elements. A
// 16-bit tile can start halfway through a word. Copy the enclosing words
// and keep the half-word offset. Each block can hold at most one cluster of
// 16-bit indices, so its number also indexes a separate box buffer.
export function layout(
  vertices: number,
  first: number,
  indices: number,
  wide: boolean
) {
  const perWord = wide ? 1 : 2;
  const indexStart = vertices * 3;
  const skip = first % perWord;
  const indexWords = Math.ceil((indices + skip) / perWord);
  const blocks = Math.ceil((indexStart + indexWords) / BLOCK);
  const clusters = Math.ceil(indices / (TRIANGLES * 3));

  return {
    indexStart,
    indexWords,
    blocks,
    clusters,
    sourceWord: Math.floor(first / perWord),
    index: indexStart * perWord + skip,
  };
}
