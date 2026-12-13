import { afterEach, expect, it, vi } from "vitest";
import { arrivals } from "../../src/components/scene/arrivals";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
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
    cache.request(a, 0);
    cache.request(b, 1);
    cache.update();

    expect(received).toEqual([undefined, undefined]);
    expect(cache.loading).toBe(2);
    arrivals.settle({ ms: 100, bytes: 45 });
    expect(cache.loading).toBe(1);
    cache.request(c, 2);
    cache.update();
    expect(received[2]).toBe(45);
    arrivals.settle(null);

    expect(cache.texture.image.data?.[0]).toBe(10);
    expect(cache.ground.image.data?.[0]).toBe(11);
    expect(cache.roads.image.data?.[0]).toBe(12);
    expect(cache.roads.image.data?.[18]).toBe(32);
    expect(cache.idle).toBe(true);
  } finally {
    stop();
    cache.dispose();
  }
});
