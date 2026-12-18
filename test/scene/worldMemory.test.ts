import { expect, it } from "vitest";
import {
  TileStorage,
  WorldMemory,
} from "../../src/components/scene/world/memory";
import { Layer } from "../../src/components/scene/world/residency";

it("separates backing storage, pool occupancy and uploaded views", () => {
  const storage = new TileStorage();
  const records = new Uint16Array(20);
  storage.retain(records, false);
  storage.retain(records.subarray(0, 4));
  storage.retain(records.subarray(4, 12));
  storage.pool("trees", 4096, 2048, 1600);
  storage.pages = 180;
  storage.auxiliary = 64;
  expect(storage.report()).toMatchObject({
    standalone: 40,
    capacity: 4096,
    reserved: 2048,
    payload: 1600,
    retained: 4096 + 64 + 40 + 180,
    gpu: 4096 + 64 + 24,
  });
});

it("samples only the current owner on demand and keeps snapshots independent", () => {
  const memory = new WorldMemory();

  const stale = memory.watch(Layer.Trees, () => {
    throw Error("stale");
  });

  let bytes = 60;

  const stop = memory.watch(Layer.Trees, (storage) => {
    storage.pages = bytes;
  });

  stale();
  const before = memory.snapshot();
  bytes = 120;
  expect(memory.snapshot().total.retained).toBe(120);
  stop();
  expect(memory.snapshot().total.retained).toBe(0);
  expect(before.total.retained).toBe(60);
});

it("measures overlapping arrivals and keeps pending bytes across interval boundaries", () => {
  const memory = new WorldMemory();
  const ground = memory.hold(Layer.Terrain, 100, 200);
  const city = memory.hold(Layer.Buildings, 80, 300);
  ground();
  const tree = memory.hold(Layer.Trees, 60);
  const before = memory.snapshot();
  expect(before.total).toMatchObject({
    decoded: 140,
    peakDecoded: 180,
    largestScratch: 300,
  });
  memory.resetPeaks();
  city();
  tree();
  const after = memory.snapshot();
  expect(after.total).toMatchObject({
    decoded: 0,
    peakDecoded: 140,
    largestScratch: 0,
  });
  expect(after.terrain.peakDecoded).toBe(0);
  expect(after.buildings.peakDecoded).toBe(80);
  expect(before.buildings.decoded).toBe(80);
});
