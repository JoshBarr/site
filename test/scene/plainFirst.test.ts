import { readFile } from "node:fs/promises";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { prepareBuildingTile } from "../../scripts/buildings/prepare";
import {
  fetchTile,
  type PackedBuildingData,
} from "../../src/components/scene/buildings/decode";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";
import { BLOCK_INDICES } from "../../src/components/scene/buildings/peaks";
import {
  HAS_TOWER,
  HAS_TRIM,
  HAS_WINDOWS,
  plainFirst,
} from "../../src/components/scene/buildings/plainFirst";
import {
  LATER_ROWS,
  TOWER_ROWS,
  TRIM_ROWS,
  WINDOWLESS_SEED,
} from "../../src/components/scene/buildings/seed";
import { server } from "../msw";

// A tile's triangles by what there is to see on them, so that roofs and blank
// walls can be drawn without the code for windows.

const encoding = { rel: { min: 0, range: 100 }, ground: { min: 0, range: 0 } };

/** A tile 100 m each way of upright and level triangles, by façade and seed. */
function tileOf(faces: { word: number; level?: boolean; seed?: number }[]) {
  const position: number[] = [];
  const extra: number[] = [];

  faces.forEach(({ word, level, seed = 0 }, i) => {
    const x = i * 10;
    position.push(x, 0, 0, 0, x + 900, 0, 0, 0);
    position.push(...(level ? [x, 0, 900, 0] : [x, 900, 0, 0]));

    for (let k = 0; k < 3; k++) extra.push(0, seed, 0, word);
  });

  const data: PackedBuildingData = {
    position: Uint16Array.from(position),
    extra: Uint16Array.from(extra),
    index: Uint16Array.from({ length: faces.length * 3 }, (_, i) => i),
    blocks: new Float32Array(6 * Math.ceil((faces.length * 3) / BLOCK_INDICES)),
    frame: [0, 0, 100, 100],
  };

  return data;
}

/** Which face each triangle of it is, in the order they're drawn. */
const order = ({ index }: PackedBuildingData) =>
  Array.from({ length: index.length / 3 }, (_, t) => index[3 * t] / 3);

describe("a tile's triangles by what's on them", () => {
  it("puts roofs and blank walls first, all still in order", () => {
    const data = tileOf([
      { word: TOWER_ROWS + 1 },
      { word: 2 },
      // Its roof has the wall's word.
      { word: 2, level: true },
      { word: TRIM_ROWS },
      { word: 0 },
      { word: LATER_ROWS + 1 },
      { word: LATER_ROWS },
      // A shed, with lamps on its walls by night.
      { word: 0, seed: WINDOWLESS_SEED },
      { word: 0, seed: WINDOWLESS_SEED, level: true },
      // A pane of its own.
      { word: 254, level: true },
    ]);

    plainFirst(data, encoding);
    expect(order(data)).toEqual([2, 4, 6, 8, 1, 5, 7, 9, 0, 3]);
    expect([...data.marks!]).toEqual([HAS_WINDOWS | HAS_TOWER | HAS_TRIM]);
  });

  it("keeps walls whose windows are yet to come from a layout with the rest", () => {
    const data = tileOf([{ word: 0 }, { word: 0 }, { word: 0 }]);
    // The second's corners are its own, put after the others.
    data.index = Uint16Array.from([0, 1, 2, 6, 7, 8, 3, 4, 5]);
    plainFirst(data, encoding, 6);
    expect(order(data)).toEqual([0, 1, 2]);
    expect([...data.marks!]).toEqual([HAS_WINDOWS]);
  });

  it("marks and bounds each block, and keeps the eaves and the far ones apart", () => {
    const n = BLOCK_INDICES / 3;

    const faces = Array.from({ length: 3 * n }, (_, i) => ({
      word: 2,
      level: i % 2 === 0,
    }));

    const data = tileOf(faces);
    data.near = 2 * BLOCK_INDICES;
    data.core = BLOCK_INDICES + 30;
    data.far = 2 * BLOCK_INDICES;
    plainFirst(data, encoding);
    const now = order(data);

    for (const [from, to] of [
      [0, n + 10],
      [n + 10, 2 * n],
      [2 * n, 3 * n],
    ]) {
      const part = now.slice(from, to);
      const roofs = part.filter((i) => i % 2 === 0);
      const walls = part.filter((i) => i % 2);
      expect(part).toEqual([...roofs, ...walls]);
      expect(Math.min(...part)).toBe(from);
      expect(Math.max(...part)).toBe(to - 1);
    }

    expect([...data.marks!]).toEqual([HAS_WINDOWS, HAS_WINDOWS, HAS_WINDOWS]);
    // The first block's half a block of roofs, then walls from the next.
    const [west, , , east] = data.blocks!;
    expect(west).toBeCloseTo(0);
    expect(east).toBeGreaterThan(
      (now[n - 1] * 10 + 900) * (100 / 65535) - 0.01
    );
  });
});

describe("a real tile", () => {
  it("has the same triangles, most of its blocks with nothing on them", async () => {
    const manifest: BuildingsManifest = JSON.parse(
      await readFile("public/buildings/manifest.json", "utf8")
    );

    const level = manifest.levels.find((l) => l.level === 7)!;

    const [, , minX, minZ, maxX, maxZ] = level.tiles.find(
      ([x, y]) => x === 65 && y === 64
    )!;

    const tile = {
      pooled: true,
      minX,
      minZ,
      maxX,
      maxZ,
      encoding: manifest.encoding,
    };

    const own = await readFile("public/buildings/7/65/64.bin");

    const file = await prepareBuildingTile(
      own.buffer.slice(own.byteOffset, own.byteOffset + own.byteLength),
      manifest.encoding
    );

    server.use(
      http.get("https://tiles.test/7/tile.bin", () =>
        HttpResponse.arrayBuffer(file.slice(0))
      )
    );

    const { data } = await fetchTile("https://tiles.test/7/tile.bin", tile);

    if (!data || !("frame" in data)) throw Error("Expected a packed tile");
    const { index, blocks, marks, near = 0, core = 0, far = 0 } = data;
    const { position } = data;
    expect(marks).toHaveLength(blocks!.length / 6);
    expect(marks!.filter((has) => has === 0).length).toBeGreaterThan(
      marks!.length / 3
    );

    // The same corners in the same turn, as often each: some it has twice.
    const triangles = (of: ArrayLike<number>, from: number, to: number) =>
      Array.from({ length: (to - from) / 3 }, (_, t) =>
        [0, 1, 2].map((k) => of[from + 3 * t + k]).join()
      ).toSorted();

    // Its triangles back to front, close up and far off each on their own.
    const again = { ...data, index: index.slice(), blocks: blocks!.slice() };

    const parts = [
      [0, core],
      [core, near],
      [far, index.length],
    ];

    for (const [from, to] of parts)
      for (let i = from; i < to; i += 3)
        again.index.set(index.subarray(to + from - i - 3, to + from - i), i);

    plainFirst(again, manifest.encoding);
    expect(again.index).not.toEqual(index);

    for (const [from, to] of parts)
      expect(triangles(again.index, from, to)).toEqual(
        triangles(index, from, to)
      );

    // As it came, it's sorted: doing it again changes nothing.
    const settled = { ...data, index: index.slice(), blocks: blocks!.slice() };
    plainFirst(settled, manifest.encoding);
    expect(settled.index).toEqual(index);
    expect(far % BLOCK_INDICES).toBe(0);

    // No corner of a block is out of its box.
    for (let i = 0; i < index.length; i += 97) {
      const at = Math.floor(i / BLOCK_INDICES) * 6;
      const x = minX + (position[4 * index[i]] / 65535) * (maxX - minX);
      expect(x).toBeGreaterThanOrEqual(blocks![at] - 0.01);
      expect(x).toBeLessThanOrEqual(blocks![at + 3] + 0.01);
    }
  });
});
