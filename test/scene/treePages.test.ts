import { brotliDecompressSync } from "node:zlib";
import { packRecords } from "../../scripts/trees/records";
import { afterEach, expect, it, vi } from "vitest";
import { TreeIndex } from "../../src/components/scene/trees/manifest";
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

function response(data: Uint16Array) {
  return new Response(
    new Uint8Array(
      brotliDecompressSync(packRecords(new Uint8Array(data.buffer)))
    )
  );
}

function records(...ids: number[]) {
  return new Uint16Array(ids.flatMap((id) => [id, 0, 0, 1]));
}

it("shares the first two bands across neighbours and keeps cached pages intact across reloads", async () => {
  const index = survey("abc");
  const [tile, other, small] = index.tiles;
  const read = treeReader(index);

  const fetch = vi.fn(async (url: string) => {
    if (url.includes("/pages/abc/0_0.bin"))
      return response(records(1, 2, 3, 4, 5));

    if (url.includes("/pages/abc/1_0.bin")) return response(records(6));

    if (url === index.url(tile, 2)) return response(new Uint16Array(60 * 4));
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
  expect(a.added).toEqual(records(1, 2, 3, 4));
  a.added.fill(0);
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

it("shares middle bands using adjusted offsets and keeps full density local", async () => {
  const index = new TreeIndex({
    ...survey("abc").manifest,
    bands: [1 / 64, 1 / 16, 1 / 4, 1],
    tiles: [
      [2, 0, 16, 0, 0, 1],
      [3, 0, 16, 0, 0, 1],
      [2, 1, 1, 0, 0, 1],
    ],
    counts: { "2/0": [1, 1, 3, 15] },
  });

  const [left, right, empty] = index.tiles;
  const read = treeReader(index);

  const get = vi.fn(async (url: string) => {
    if (url === "/trees/pages/abc/2/1_0.bin")
      return response(records(2, 3, 4, 5, 6));

    if (url === index.url(left, 3)) return response(new Uint16Array(12 * 4));
    throw Error(url);
  });

  vi.stubGlobal("fetch", get);
  const [a, b] = await Promise.all([read(left, 2), read(right, 2)]);
  expect(a).toEqual({ added: records(2, 3), start: 1, bandsLoaded: 3 });
  expect(b).toEqual({ added: records(4, 5, 6), start: 1, bandsLoaded: 3 });
  expect(read.cached(left, 2)).toBe(true);
  expect(read.cached(left, 0)).toBe(false);
  expect(read.pageBytes()).toBe(40);
  expect((await read(empty, 2)).added.length).toBe(0);
  expect(get).toHaveBeenCalledTimes(1);
  const dense = await read(left, 3);
  expect(dense.start).toBe(3);
  expect(dense.added.length).toBe(48);
  expect(get).toHaveBeenCalledTimes(2);
  expect(read.trim(40, 1, (t) => t === right)).toBe(0);
  expect(read.trim(40, 1, () => false)).toBe(1);
  expect(read.pageBytes()).toBe(0);
});

it("retries a broken page at its published URL without fetching source bands", async () => {
  const index = survey("abc");
  const read = treeReader(index);
  const [tile] = index.tiles;

  const get = vi
    .fn()
    .mockResolvedValueOnce(response(records(1)))
    .mockResolvedValueOnce(response(records(1, 2, 3, 4, 5)));

  vi.stubGlobal("fetch", get);
  await expect(read(tile, 0)).rejects.toThrow("unexpected size");
  expect((await read(tile, 0)).added).toEqual(records(1, 2, 3, 4));
  expect(get.mock.calls.map(([url]) => url)).toEqual(
    Array(2).fill("/trees/pages/abc/0_0.bin")
  );
});
