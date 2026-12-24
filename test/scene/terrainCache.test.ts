import { Box3, PerspectiveCamera, Vector3 } from "three/webgpu";
import { afterEach, expect, it, vi } from "vitest";
import { arrivals } from "../../src/components/scene/arrivals";
import { Demand, Layer } from "../../src/components/scene/world/residency";
import { ReadAdmission } from "../../src/components/scene/world/admission";
import { WorldMemory } from "../../src/components/scene/world/memory";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import {
  cutRoadbed,
  overlaps,
  preserveSurvey,
  type Roadbed,
} from "../../src/components/scene/terrain/roadbed";
import { selectNodes } from "../../src/components/scene/terrain/quadtree";
import { parkGround } from "../../scripts/cities/wellington/waitangi/prepare";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { TileCache } from "../../src/components/scene/terrain/TileCache";

afterEach(() => vi.unstubAllGlobals());

it("uses shared, versioned caster pages only for the listed WebP ranges", () => {
  const index = new TileIndex({
    crs: "",
    origin: [0, 0],
    rootSize: 32,
    tileCells: 2,
    apron: 0,
    encoding: { offset: 0, scale: 1 },
    levels: [],
    versions: { "4/0/0": "near" },
    casterPages: [
      { version: "hills", ranges: { "3/0/0": [0, 11], "3/0/1": [11, 26] } },
    ],
  });

  expect(index.source(3, 0, 0)).toEqual({
    url: "/terrain-baked/caster-0.bin?v=hills",
    range: { page: 0, start: 0, end: 11 },
  });
  expect(index.source(3, 0, 1)).toEqual({
    url: "/terrain-baked/caster-0.bin?v=hills",
    range: { page: 0, start: 11, end: 26 },
  });
  expect(index.source(4, 0, 0)).toEqual({
    url: "/terrain-baked/4/0/0.webp?v=near",
  });
});

it("returns a terrain buffer to the worker only after copying all three layers", () => {
  const index = new TileIndex({
    crs: "",
    origin: [0, 0],
    rootSize: 32,
    tileCells: 2,
    apron: 0,
    encoding: { offset: 0, scale: 1 },
    levels: [
      {
        level: 2,
        resolution: 4,
        range: [0, 3, 0, 1],
        tiles: [
          [0, 0, 0, 1],
          [1, 0, 0, 1],
          [2, 0, 0, 1],
        ],
      },
    ],
  });

  const received: (number | undefined)[] = [];

  class Worker {
    onmessage!: (event: { data: object }) => void;

    postMessage(
      request: { id: number; buffer?: ArrayBuffer },
      transfer: ArrayBuffer[]
    ) {
      const { id, buffer } = structuredClone(request, { transfer });
      received.push(buffer?.byteLength);
      const data = buffer ?? new ArrayBuffer(45);
      const value = received.length * 10;
      const heights = new Uint8Array(data, 0, 18).fill(value);
      const ground = new Uint8Array(data, 18, 18).fill(value + 1);
      const roads = new Uint8Array(data, 36, 9).fill(value + 2);

      this.onmessage({
        data: structuredClone(
          { id, heights, ground, roads },
          { transfer: [data] }
        ),
      });
    }

    terminate() {}
  }

  vi.stubGlobal("Worker", Worker);
  vi.stubGlobal("location", new URL("http://localhost/"));
  const cache = new TileCache(index, 4, 1);
  const memory = new WorldMemory();
  const reads = new ReadAdmission(true, undefined, memory);
  memory.watch(Layer.Terrain, (storage) => cache.measureStorage(storage));
  const stop = arrivals.drain();

  try {
    const [a, b, c] = index.tilesAt(2);

    cache.request(a, 0);
    cache.request(b, 1);
    cache.update(reads);
    expect(memory.snapshot().terrain).toMatchObject({
      capacity: 180,
      reserved: 0,
      decoded: 90,
      spare: 0,
    });

    expect(received).toEqual([undefined, undefined]);
    expect(cache.loading).toBe(2);
    // A cut puts b out of view. Only a still has a claim, even though
    // its shadow request has a much worse local priority than b had.
    cache.request(a, 1e9, Demand.Secondary);
    cache.update();
    arrivals.settle({ ms: 100, bytes: 45 });
    expect(memory.snapshot().terrain).toMatchObject({
      capacity: 180,
      reserved: 45,
      decoded: 45,
      spare: 45,
    });
    expect(cache.loading).toBe(1);
    expect(cache.heightAt(-12, -12, 2)).toBeDefined();
    expect(cache.heightAt(-12, -12, 3)).toBeUndefined();
    cache.request(c, 2);
    cache.update(reads);
    expect(received[2]).toBe(45);
    arrivals.settle(null);
    expect(memory.snapshot().terrain).toMatchObject({
      capacity: 180,
      reserved: 135,
      decoded: 0,
      peakDecoded: 90,
      spare: 90,
      retained: 270,
      gpu: 180,
    });

    // All three baked heights survive the shared buffer's reuse.
    const bytes = cache.texture.image.data!;
    expect([bytes[0], bytes[18], bytes[36]]).toEqual([10, 20, 30]);
    expect(cache.ground.image.data?.[0]).toBe(11);
    expect(cache.roads.image.data?.[0]).toBe(12);
    expect(cache.roads.image.data?.[18]).toBe(32);
    expect(cache.idle).toBe(true);

    // A worker gets independent layers with the same sampling at the seam.
    const ground = parkGround({
      tiles: [a, b].map((tile, i) => ({
        x: i * 8,
        z: 0,
        heights: cache.copyHeights(cache.use(tile)!),
      })),
      size: 8,
      cells: 2,
      apron: 0,
      encoding: index.manifest.encoding,
    });

    for (const x of [0, 7.99, 8, 8.01, 15]) {
      expect(ground(x, 4)).toBeCloseTo(
        cache.heightAt(x - 16, -12)! * VERTICAL_SCALE
      );
    }

    const snapshot = ground(8, 4);
    bytes.fill(0);
    expect(ground(8, 4)).toBe(snapshot);
  } finally {
    stop();
    cache.dispose();
  }
});

it("requests missing ancestors only while they can improve the selected patches", () => {
  const index = new TileIndex({
    crs: "",
    origin: [0, 0],
    rootSize: 32,
    tileCells: 2,
    apron: 0,
    encoding: { offset: 0, scale: 1 },
    levels: [0, 1, 2].map((level) => ({
      level,
      resolution: 16 / 2 ** level,
      range: [0, 2 ** level, 0, 2 ** level],
      tiles: [[0, 0, 0, 1]],
    })),
  });

  const cache = new TileCache(index, 4, 0);
  const request = vi.spyOn(cache, "request");
  const use = vi.spyOn(cache, "use");
  const camera = new PerspectiveCamera();

  const draw = () => {
    request.mockClear();
    selectNodes(
      index,
      cache,
      camera,
      { lodFactor: 10, gridSize: 1, maxNodes: 16, frustumCulled: false },
      []
    );

    return request.mock.calls.map(([tile]) => tile.level).sort();
  };

  expect(draw()).toEqual([0, 1, 2]);
  expect(
    request.mock.calls.every(([, , need]) => need === Demand.Coverage)
  ).toBe(true);
  use.mockImplementation((tile) => (tile.level === 0 ? 0 : undefined));
  expect(draw()).toEqual([1, 2]);
  expect(request.mock.calls.every(([, , need]) => need === Demand.Detail)).toBe(
    true
  );
  use.mockImplementation((tile) => (tile.level === 2 ? 1 : undefined));
  expect(draw()).toEqual([]);
  cache.dispose();
});

it("keeps the distant survey only where finer terrain covers the filter footprint", () => {
  const index = new TileIndex({
    crs: "",
    origin: [0, 0],
    rootSize: 4096,
    tileCells: 256,
    apron: 1,
    encoding: { offset: 0, scale: 1 },
    levels: [
      {
        level: 1,
        resolution: 8,
        range: [0, 2, 0, 1],
        tiles: [
          [0, 0, 0, 1],
          [1, 0, 0, 1],
        ],
      },
      {
        level: 2,
        resolution: 4,
        range: [1, 3, 0, 1],
        tiles: [
          [1, 0, 0, 1],
          [2, 0, 0, 1],
        ],
      },
      {
        level: 3,
        resolution: 2,
        range: [2, 4, 0, 1],
        tiles: [
          [2, 0, 0, 1],
          [3, 0, 0, 1],
        ],
      },
    ],
  });

  const [west, east] = index.tilesAt(1);
  const row = 32 * index.samples;
  // x = 128 starts the finer coverage. Keep grading along its edge.
  expect(preserveSurvey(index, west, row + 129)).toBe(false);
  expect(preserveSurvey(index, west, row + 131)).toBe(true);

  // Both sides must make the same decision across all three shared columns.
  for (let k = 0; k < 3; k++) {
    expect(preserveSurvey(index, west, row + 256 + k)).toBe(true);
    expect(preserveSurvey(index, east, row + k)).toBe(true);
  }

  // A visible street can use the 4 m grid even with 2 m data available.
  expect(preserveSurvey(index, index.tilesAt(2)[0], row + 50)).toBe(false);
});

it("bakes overlapping streets to the lower grade on both tile aprons", () => {
  const index = new TileIndex({
    crs: "",
    origin: [0, 0],
    rootSize: 32,
    tileCells: 4,
    apron: 1,
    encoding: { offset: 0, scale: 1 },
    levels: [
      {
        level: 1,
        resolution: 4,
        range: [0, 2, 0, 1],
        tiles: [
          [0, 0, 0, 30],
          [1, 0, 0, 30],
        ],
      },
    ],
  });

  const bed = (h: number): Roadbed => ({
    box: new Box3(new Vector3(-8, 0, -9), new Vector3(8, 30, -7)),
    roads: [
      {
        rows: [
          -80,
          -80,
          0,
          -10,
          h,
          h,
          h,
          0,
          1,
          80,
          -80,
          0,
          -10,
          h,
          h,
          h,
          160,
          1,
        ],
      },
    ],
  });

  const low = bed(500),
    high = bed(1000);

  for (const tile of index.tilesAt(1)) {
    const heights = new Uint8Array(index.samples ** 2 * 2).fill(255);

    for (const road of tile.x ? [low, high] : [high, low]) {
      expect(overlaps(index, tile, road)).toBe(true);
      cutRoadbed(index, tile, heights, road);
    }

    const at = (3 * index.samples + (tile.x ? 0 : 4)) * 2;
    expect(heights.slice(at, at + 6)).toEqual(
      new Uint8Array([0, 5, 0, 5, 0, 5])
    );
  }
});
