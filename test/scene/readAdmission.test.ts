import { PerspectiveCamera } from "three/webgpu";
import { expect, it, vi } from "vitest";
import {
  admissionFor,
  ReadAdmission,
} from "../../src/components/scene/world/admission";
import {
  type Claim,
  Demand,
  Layer,
} from "../../src/components/scene/world/residency";
import { ReadTrace } from "../../src/components/scene/world/readTrace";

function frame(reads = new ReadAdmission()) {
  const started: string[] = [];
  const declined: string[] = [];
  reads.begin(true);

  function offer(name: string, layer: number, demand: Demand, cached = false) {
    const claim: Claim = { demand, priority: 0 };
    reads.offer({
      layer,
      claim,
      cached,
      start: () => started.push(name),
      decline: () => declined.push(name),
    });

    return claim;
  }

  return { reads, offer, started, declined };
}

it("compares the latest claims after all selectors, preserving local order", () => {
  const { reads, offer, started } = frame();
  offer("preload", Layer.Buildings, Demand.Preload);
  offer("cached", Layer.Trees, Demand.Coverage, true);
  offer("shadow", Layer.Terrain, Demand.Secondary);
  offer("city A", Layer.Buildings, Demand.Detail);
  const trees = offer("forest", Layer.Trees, Demand.Secondary);
  offer("city B", Layer.Buildings, Demand.Detail);
  offer("ground", Layer.Terrain, Demand.Coverage);
  trees.demand = Demand.Coverage;
  expect(started).toEqual([]);
  reads.dispatch();
  expect(started).toEqual([
    "ground",
    "forest",
    "city A",
    "city B",
    "cached",
    "shadow",
    "preload",
  ]);
});

it("lends only spare slots and leaves room for both other families after a cut", () => {
  const { reads, offer, started, declined } = frame();
  reads.occupy(Layer.Trees, 6);

  for (let i = 0; i < 10; i++)
    offer("cached " + i, Layer.Trees, Demand.Coverage, true);
  reads.dispatch();
  expect(started).toHaveLength(8);
  expect(declined).toEqual(["cached 8", "cached 9"]);

  const cut = frame(reads);
  reads.occupy(Layer.Trees, 14);
  cut.offer("preload", Layer.Buildings, Demand.Preload);
  cut.offer("city", Layer.Buildings, Demand.Coverage);
  cut.offer("ground", Layer.Terrain, Demand.Coverage);
  reads.dispatch();
  expect(cut.started).toEqual(["ground", "city"]);
  expect(cut.declined).toEqual(["preload"]);
  expect(started).toHaveLength(8);
});

it("protects partially busy workers and counts decoded pages until installation", () => {
  const { reads, offer, started, declined } = frame();
  reads.occupy(Layer.Terrain, 6);
  reads.occupy(Layer.Trees, 6);
  reads.occupy(Layer.Buildings, 2);
  offer("cached A", Layer.Trees, Demand.Coverage, true);
  offer("cached B", Layer.Trees, Demand.Coverage, true);
  offer("shadow", Layer.Buildings, Demand.Secondary);
  reads.dispatch();
  expect(started).toEqual(["cached A"]);
  expect(declined).toEqual(["cached B", "shadow"]);

  const next = frame(reads);
  reads.occupy(Layer.Terrain, 6);
  reads.occupy(Layer.Trees, 7);
  reads.occupy(Layer.Buildings, 2);
  next.offer("city", Layer.Buildings, Demand.Detail);
  reads.dispatch();
  expect(next.started).toEqual(["city"]);
});

it("keeps standalone and first-view reads immediate and isolates cameras", () => {
  const camera = new PerspectiveCamera();
  const reads = admissionFor(camera);
  expect(admissionFor(camera)).toBe(reads);
  expect(admissionFor(camera.clone())).not.toBe(reads);
  const start = vi.fn();

  const job = {
    layer: Layer.Terrain,
    claim: { demand: Demand.Detail, priority: 0 },
    start,
  };

  reads.offer(job);
  reads.begin(false);
  reads.offer(job);
  expect(start).toHaveBeenCalledTimes(2);
  expect(reads.canBorrow(6)).toBe(false);
  const off = frame(new ReadAdmission(false));
  off.offer("now", Layer.Trees, Demand.Detail);
  expect(off.started).toEqual(["now"]);
});

it("charges only continuous demand in the current class to the slot wait", () => {
  const trace = new ReadTrace();
  const claim: Claim = { demand: Demand.Secondary, priority: 0 };
  const clock = vi.spyOn(performance, "now");

  try {
    trace.record();

    for (const time of [10, 20, 30, 40]) {
      clock.mockReturnValue(time);
      trace.begin();

      if (time === 30) claim.demand = Demand.Coverage;
      trace.want(Layer.Buildings, "a", claim);
    }

    const job = trace.start(Layer.Buildings, "a", claim)!;
    clock.mockReturnValue(52);
    job.ready({ transfer: 8, decode: 3 });
    clock.mockReturnValue(60);
    job.installed();
    expect(trace.take()).toEqual([
      {
        layer: Layer.Buildings,
        demand: Demand.Coverage,
        start: 40,
        wait: 10,
        ready: 52,
        installed: 60,
        times: { transfer: 8, decode: 3 },
      },
    ]);
    expect(trace.start(Layer.Buildings, "a", claim)).toBeUndefined();
  } finally {
    clock.mockRestore();
  }
});
