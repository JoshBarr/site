import { Box3, PerspectiveCamera, Vector3 } from "three/webgpu";
import { afterEach, expect, it, vi } from "vitest";
import { arrivals } from "../../src/components/scene/arrivals";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { cutRoadbed } from "../../src/components/scene/terrain/roadbed";
import { selectNodes } from "../../src/components/scene/terrain/quadtree";
import { TileCache } from "../../src/components/scene/terrain/TileCache";

afterEach(() => vi.unstubAllGlobals());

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
  const stop = arrivals.drain();

  try {
    const [a, b, c] = index.tilesAt(2);

    const bed = (h: number) => ({
      box: new Box3(new Vector3(-16, 0, -16), new Vector3(0, 100, -8)),
      roads: [
        {
          rows: [
            -160,
            -160,
            0,
            -20,
            h,
            h,
            h,
            0,
            1,
            0,
            -160,
            0,
            -20,
            h,
            h,
            h,
            160,
            1,
          ],
        },
      ],
    });

    // Register the first road before the terrain arrives, the second
    // after the worker buffer has already been transferred back.
    const restore = cache.addRoadbed(bed(1000));
    cache.request(a, 0);
    cache.request(b, 1);
    cache.update();

    expect(received).toEqual([undefined, undefined]);
    expect(cache.loading).toBe(2);
    arrivals.settle({ ms: 100, bytes: 45 });
    expect(cache.loading).toBe(1);
    expect(cache.heightAt(-12, -12, 2)).toBeDefined();
    expect(cache.heightAt(-12, -12, 3)).toBeUndefined();
    cache.request(c, 2);
    cache.update();
    expect(received[2]).toBe(45);
    arrivals.settle(null);

    const bytes = cache.texture.image.data!;
    expect(bytes[0] * 256 + bytes[1]).toBe(10);
    const remove = cache.addRoadbed(bed(500));
    expect(bytes[0] * 256 + bytes[1]).toBe(5);
    restore();
    expect(bytes[0] * 256 + bytes[1]).toBe(5);
    remove();
    expect(cache.texture.image.data?.[0]).toBe(10);

    // A single bed can lower the same sample twice. The second bed
    // only becomes visible when the deeper one leaves first.
    const deep = bed(600);
    deep.roads.push(...bed(300).roads);
    const undo = cache.addRoadbed(deep);
    const shallow = bed(800);
    const reveal = cache.addRoadbed(shallow);
    expect(bytes[0] * 256 + bytes[1]).toBe(3);
    undo();
    expect(bytes[0] * 256 + bytes[1]).toBe(8);
    const expected = new Uint8Array(18).fill(10);
    cutRoadbed(index, a, expected, shallow);
    expect(bytes.slice(0, 18)).toEqual(expected);
    reveal();
    expect(bytes[0] * 256 + bytes[1]).toBe(2570);
    const version = cache.version;
    cache.addRoadbed(bed(1000000))();
    expect(cache.version).toBe(version);
    expect(cache.ground.image.data?.[0]).toBe(11);
    expect(cache.roads.image.data?.[0]).toBe(12);
    expect(cache.roads.image.data?.[18]).toBe(32);
    expect(cache.idle).toBe(true);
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
  use.mockImplementation((tile) => (tile.level === 0 ? 0 : undefined));
  expect(draw()).toEqual([1, 2]);
  use.mockImplementation((tile) => (tile.level === 2 ? 1 : undefined));
  expect(draw()).toEqual([]);
  cache.dispose();
});
