import { afterEach, expect, it, vi } from "vitest";
import {
  clearRoads,
  TreeIndex,
} from "../../src/components/scene/trees/manifest";
import { treeReader } from "../../src/components/scene/trees/pages";

afterEach(() => vi.unstubAllGlobals());

function survey(version?: string) {
  return new TreeIndex({
    attribution: "",
    origin: [0, 0],
    rootSize: 8192,
    level: 3,
    bands: [1 / 64, 1 / 16, 1],
    encoding: { ground: { offset: 0, scale: 1 }, heightStep: 1, radiusStep: 1 },
    version,
    tiles: [
      [1, 1, 64, 0, 0, 1],
      [4, 1, 16, 0, 0, 1],
      [2, 1, 1, 0, 0, 1],
    ],
  });
}

function records(...ids: number[]) {
  return new Uint16Array(ids.flatMap((id) => [id, 0, 0, 1]));
}

it("shares the first two bands across neighbours and preserves original road indices on reload", async () => {
  const index = survey("abc");
  const [tile, other, small] = index.tiles;
  const read = treeReader(index);

  const fetch = vi.fn(async (url: string) => {
    if (url.includes("/pages/abc/0_0.bin"))
      return new Response(records(1, 2, 3, 4, 5));

    if (url.includes("/pages/abc/1_0.bin")) return new Response(records(6));

    if (url === index.url(tile, 2))
      return new Response(new Uint16Array(60 * 4));
    throw new Error(url);
  });

  vi.stubGlobal("fetch", fetch);
  const pending = read(tile, 0);
  expect(read.trim(1024, 1, () => false)).toBe(0);
  expect(read.pageBytes()).toBe(0);
  expect(read.cached(small)).toBe(false);
  const [a, b] = await Promise.all([pending, read(small, 0)]);
  expect(read.cached(tile)).toBe(true);
  expect(read.cached(small)).toBe(true);
  expect(read.cached(other)).toBe(false);
  expect(read.pageBytes()).toBe(5 * 8);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(a.bandsLoaded).toBe(2);
  expect(a.start).toBe(0);
  expect(b.added).toEqual(records(5));
  expect(clearRoads(a.added, a.start, [0, 2])).toEqual(records(2, 4));
  expect((await read(tile, 0)).added).toEqual(records(1, 2, 3, 4));
  expect((await read(other, 0)).added).toEqual(records(6));
  expect((await read(tile, 2)).start).toBe(4);
  expect(read.pageBytes()).toBe(6 * 8);
  expect(fetch).toHaveBeenCalledTimes(3);
  // A single active neighbour protects the entire packed page. A later
  // request for a released page may use the network again.
  expect(read.trim(1024, 2, (t) => t === small)).toBe(1);
  expect(read.cached(other)).toBe(false);
  expect(read.cached(tile)).toBe(true);
  expect(read.pageBytes()).toBe(5 * 8);
  expect((await read(other, 0)).added).toEqual(records(6));
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(read.trim(1, 1, () => false)).toBe(1);
  expect(read.pageBytes()).toBe(8);
});

it("reads the individual bands for a missing or truncated page and skips empty files", async () => {
  for (const version of ["missing", "truncated", undefined]) {
    const index = survey(version);
    const [, , small] = index.tiles;
    const read = treeReader(index);

    const fetch = vi.fn(async (url: string) => {
      if (url === index.url(small, 0)) return new Response(records(9));

      return version === "missing"
        ? new Response(null, { status: 404 })
        : new Response(records(0));
    });

    vi.stubGlobal("fetch", fetch);
    expect(await read(small, 0)).toEqual({
      added: records(9),
      start: 0,
      bandsLoaded: 1,
    });
    expect((await read(small, 1)).added).toHaveLength(0);
    expect(read.cached(small)).toBe(false);
    expect(read.pageBytes()).toBe(0);
    expect(fetch).toHaveBeenCalledTimes(version ? 2 : 1);
  }
});
