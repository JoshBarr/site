import { beforeEach, describe, expect, it, vi } from "vitest";
import { TerrainHorizon } from "../../src/components/scene/terrain/horizon";
import { Box3, Frustum, Vector3 } from "three/webgpu";
import {
  markSeen,
  stretchBounds,
} from "../../src/components/scene/traffic/stretches";
import { keepToKerb } from "../../src/components/scene/buses/run";
import { Roads } from "../../src/components/scene/traffic/roads";
import {
  DISTANT_TRAFFIC,
  NEAR_TRAFFIC,
  SECTION,
  placeBumpers,
  RoadUser,
  Traffic,
} from "../../src/components/scene/traffic/sim";
import { TileIndex } from "../../src/components/scene/terrain/manifest";

const ORIGIN: [number, number] = [1740000, 5430000];

const index = new TileIndex({
  crs: "EPSG:2193",
  origin: ORIGIN,
  rootSize: 1,
  tileCells: 1,
  apron: 0,
  encoding: { offset: 0, scale: 1 },
  levels: [{ level: 0, resolution: 1, range: [0, 1, 0, 1], tiles: [] }],
});

/** A town street 2 km long running east, a lane each way, at 50. */
function street() {
  const points: number[] = [];

  for (let x = 0; x <= 2000; x += 50) points.push(ORIGIN[0] + x, ORIGIN[1], 0);

  return new Roads(
    {
      flags: { tunnel: 1, bridge: 2, twoWay: 4 },
      junction: { joins: 1, leaves: 2 },
      links: [],
      legs: [],
      carriageways: {
        EAST: {
          road: "SH1",
          points,
          spans: [[0, 1, 2, 4, 50]],
          junctions: [],
          links: [],
          legs: [],
        },
      },
    },
    index
  );
}

/** Busy: a weekday morning peak. */
const PEAK = new Date("2026-11-03T19:30:00Z");

const LENGTH = 12.5;
const GAP = 2;

/** A bus heading east in the kerb lane (left of the line, so north, -z). */
function bus(x: number, speed = 0, held = 0): RoadUser {
  return {
    id: "bus",
    x,
    y: 0.25,
    z: -1.6,
    dx: 1,
    dz: 0,
    length: LENGTH,
    width: 2.5,
    speed,
    held,
  };
}

/**
 * Mulberry32 from `seed`: the same cars every run. Traffic's filled at
 * random, and about one fill in a hundred puts no car beside the bus to be
 * held up, which failed deploys.
 */
function seeded(seed: number) {
  let a = seed;

  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

beforeEach(() => {
  vi.spyOn(Math, "random").mockImplementation(seeded(1));
});

function traffic() {
  const sim = new Traffic(street(), index, 2000);
  sim.setConditions(null, 25, PEAK);

  return sim;
}

describe("terrain horizon", () => {
  it("shares only the queried bearings and retries missing tiles when they arrive", () => {
    const horizon = new TerrainHorizon(5);
    const eye = new Vector3(0, 25, 0);
    let reads = 0;

    const terrain = {
      version: 0,
      heightAt(_x: number, _z: number, min = 0) {
        reads++;

        return this.version === 2 && min === 5 ? 100 : undefined;
      },
    };

    horizon.update(eye, terrain, 0);
    expect(horizon.hides(900, 0, eye.y, 60, 10)).toBe(false);
    expect(reads).toBe(0);
    expect(horizon.hides(1200, 0, eye.y, 60, 10)).toBe(false);
    // Just the central sample on the four rings in front of this box.
    expect(reads).toBe(4);
    expect(horizon.hides(1300, -1, eye.y, 60, 10)).toBe(false);
    const version = horizon.version;
    horizon.update(eye, terrain, 1);
    expect(reads).toBe(4);
    terrain.version++;
    horizon.update(eye, terrain, 2);
    expect(reads).toBe(8);
    expect(horizon.version).toBe(version);
    terrain.version++;
    horizon.update(eye, terrain, 3);
    expect(horizon.version).toBeGreaterThan(version);
    expect(horizon.hides(1200, 0, eye.y, 60, 10)).toBe(true);
  });

  it("drops cached cover when the camera crosses the motion allowance", () => {
    const horizon = new TerrainHorizon(5);
    const eye = new Vector3(0, 25, 0);
    const box = new Box3(new Vector3(1200, 0, -10), new Vector3(1220, 60, 10));
    const terrain = { heightAt: (x: number) => (x <= 120 ? 100 : 0) };

    horizon.update(eye, terrain, 0);
    expect(horizon.hidesBox(box, eye)).toBe(true);
    eye.x = 5;
    horizon.update(eye, terrain, 0.01);
    expect(horizon.hidesBox(box, eye)).toBe(true);
    eye.x = 6;
    expect(horizon.hidesBox(box, eye)).toBe(false);
    horizon.update(eye, terrain, 0.02);
    expect(horizon.hidesBox(box, eye)).toBe(false);
  });

  it("checks the entire tile, refreshes settled views and opens cutaways immediately", () => {
    const horizon = new TerrainHorizon(5);
    const eye = new Vector3(100, 10, 100);
    const box = new Box3(new Vector3(3000, 0, 0), new Vector3(3200, 50, 200));

    const terrain = {
      heightAt: (_x: number, z: number) => (z < 180 ? 84.1 : 0),
    };

    expect(horizon.hidesBox(box, eye)).toBe(false);
    horizon.update(eye, terrain, 0);
    expect(horizon.hidesBox(box, eye)).toBe(true);
    const version = horizon.version;
    horizon.update(eye, terrain, 1);
    expect(horizon.version).toBe(version);
    box.max.y = 2500;
    expect(horizon.hidesBox(box, eye)).toBe(false);
    box.max.y = 50;
    box.max.z = 3000;
    expect(horizon.hidesBox(box, eye)).toBe(false);
    box.max.z = 200;
    horizon.update(eye, terrain, 1.01, false);
    expect(horizon.hidesBox(box, eye)).toBe(false);
    expect(horizon.version).toBeGreaterThan(version);
    horizon.update(eye, terrain, 1.02);
    expect(horizon.hidesBox(box, eye)).toBe(true);
    terrain.heightAt = () => 0;
    horizon.update(eye, terrain, 2);
    expect(horizon.hidesBox(box, eye)).toBe(false);
  });

  it("only hides a distant stretch when the entire width is covered", () => {
    const horizon = new TerrainHorizon(5);
    const eye = new Vector3(0, 25, 0);

    const terrain = {
      heightAt: (_x: number, _z: number): number | undefined => 75,
    };

    horizon.update(eye, terrain, 0);
    expect(horizon.hides(3000, 0, eye.y, 60, 200)).toBe(true);
    expect(horizon.hides(900, 0, eye.y, 60, 200)).toBe(false);
    expect(horizon.hides(3000, 0, 100, 60, 200)).toBe(false);
    expect(horizon.hides(3000, 0, eye.y, 1800, 200)).toBe(false);
    // A gap just across the wrap at zero azimuth exposes the left edge.
    terrain.heightAt = (x, z) => (Math.abs(z + x * 0.05) < 3 ? 0 : 75);
    horizon.update(eye, terrain, 1);
    expect(horizon.hides(3000, 0, eye.y, 60, 200)).toBe(false);
    terrain.heightAt = () => undefined;
    horizon.update(eye, terrain, 2);
    expect(horizon.hides(3000, 0, eye.y, 60, 200)).toBe(false);
  });

  it("uses a distant ridge only for objects entirely beyond it", () => {
    const horizon = new TerrainHorizon(5);
    const eye = new Vector3(0, 30, 0);

    const heightAt = (x: number, _z: number, min = 0) =>
      x > 2300 && x < 2450 && min === 5 ? 240 : 0;

    horizon.update(eye, { heightAt }, 0);
    expect(horizon.hides(5000, 0, eye.y, 100, 200)).toBe(true);
    expect(horizon.hides(2500, 0, eye.y, 100, 200)).toBe(false);
    expect(horizon.hides(1500, 0, eye.y, 100, 200)).toBe(false);
  });

  it("keeps distant cars visible at a lower update rate until covered", () => {
    const sim = new Traffic(street(), index, 2000);
    const [flow] = sim.flows;
    const bounds = [stretchBounds(flow.road)];
    const eye = new Vector3(0, 20, 0);
    const view = new Frustum();

    for (const plane of view.planes) plane.constant = 10000;
    markSeen(sim, bounds, view, eye, 5000, undefined, 1000);
    expect(flow.seen[0]).toBe(1);
    expect(flow.seen.at(-1)).toBe(2);
    const hills = new TerrainHorizon(5);
    hills.update(eye, { heightAt: () => 100 }, 0);
    markSeen(sim, bounds, view, eye, 5000, hills, 1000);
    expect(flow.seen[0]).toBe(1);
    expect(flow.seen.at(-1)).toBe(0);
  });
});

describe("traffic sharing the road with buses", () => {
  it("finds the carriageway a bus is going along, and not the other way", () => {
    const roads = street();
    const at = { carriageway: -1, s: 0, lateral: 0, i: 0 };

    expect(roads.find(510, 0.25, -1.6, 1, 0, at)).toBe(true);
    expect(at.s).toBeCloseTo(510);
    expect(at.lateral).toBeCloseTo(-1.6);
    expect(roads.find(510, 0.25, -1.6, -1, 0, at)).toBe(false);
    // Well off the road, or on a bridge over it.
    expect(roads.find(510, 0.25, -30, 1, 0, at)).toBe(false);
    expect(roads.find(510, 12, -1.6, 1, 0, at)).toBe(false);
  });

  it("says how far over the kerb lane's middle is, on the road", () => {
    const roads = street();

    // Half a metre left of the line; the lane's middle is 1.6 m left.
    expect(roads.toKerb(510, 0.25, -0.5, 1, 0)).toBeCloseTo(-1.1);
    expect(roads.toKerb(510, 0.25, -40, 1, 0)).toBeNaN();
  });

  it("moves a bus's run into the kerb lane on the road, easing over", () => {
    // From 200 m short of the street's start, half a metre left of its line.
    const xs = Array.from({ length: 161 }, (_, i) => -200 + i * 5);

    const { points } = keepToKerb(
      { points: xs.map((x) => [x, 0.25, -0.5]), s: xs.map((x) => x + 200) },
      street()
    );

    const at = (x: number) => points[xs.indexOf(x)][2];

    expect(at(-200)).toBeCloseTo(-0.5);
    expect(at(400)).toBeCloseTo(-1.6);
    // Over once it's on, no faster than a metre in 15.
    expect(at(-5)).toBeCloseTo(-0.5);
    expect(at(10)).toBeCloseTo(-0.5 - 15 / 15);
  });

  it("holds a bus back behind the car ahead of it", () => {
    const sim = traffic();
    const [flow] = sim.flows;
    const car = flow.cars.find((c) => c.lane === 0 && c.s > 400 && c.s < 1600)!;
    // The bus's front 1 m short of the car's back.
    const middle = car.s - car.length - 1 - LENGTH / 2;

    expect(sim.share(bus(middle), GAP)).toBeCloseTo(GAP - 1);
  });

  it("keeps cars out of a moving bus, holding it up a while", () => {
    const sim = traffic();
    const [flow] = sim.flows;
    const dt = 1 / 60;
    let middle = 300;
    let hold = 0;
    let front = -Infinity;
    let worst = 0;
    let most = 0;

    for (let frame = 0; frame < 60 * 30; frame++) {
      sim.step(dt);

      // Once traffic's had a step to deal with where the bus was.
      for (const car of flow.cars) {
        if (car.lane !== 0 || car.leaving) continue;

        const into =
          Math.min(car.s, front) - Math.max(car.s - car.length, front - LENGTH);

        worst = Math.max(worst, into);
      }

      // As the buses layer does: on at its run's pace, less the hold.
      hold = Math.max(hold - 3 * dt, 0);
      middle += 12 * dt;
      hold += sim.share(bus(middle - hold, 12, hold), GAP);
      front = middle - hold + LENGTH / 2;
      most = Math.max(most, hold);
    }

    // Never more than a step's travel into it before it's dealt with.
    expect(worst).toBeLessThan(0.5);
    // Traffic made way, but not all at once.
    expect(front).toBeGreaterThan(300 + 12 * 30 * 0.5);
    expect(most).toBeGreaterThan(GAP * 2);
  });

  it("queues traffic behind a bus that's stopped", () => {
    const sim = traffic();
    const [flow] = sim.flows;
    const middle = 1200;

    for (let frame = 0; frame < 60 * 40; frame++) {
      sim.share(bus(middle), GAP);
      sim.step(1 / 60);
    }

    const back = middle - LENGTH / 2;

    const behind = flow.cars
      .filter((c) => c.lane === 0 && !c.leaving && c.s < back + 1)
      .sort((a, b) => b.s - a.s);

    expect(back - behind[0].s).toBeGreaterThan(0);
    expect(back - behind[0].s).toBeLessThan(5);
    expect(behind[0].v).toBeLessThan(0.5);
  });
});

describe("traffic when the scene's clock jumps", () => {
  /** The small hours, the night after PEAK's morning. */
  const NIGHT = new Date("2026-11-03T15:00:00Z");

  it("fills the roads afresh for the new time, not settling slowly", () => {
    const sim = new Traffic(street(), index, 2000);
    sim.setConditions(null, null, PEAK);
    const busy = sim.count;

    sim.setConditions(null, null, NIGHT);
    expect(sim.count).toBe(busy);

    sim.refill();
    sim.setConditions(null, null, NIGHT);
    expect(busy).toBeGreaterThan(40);
    expect(sim.count).toBeLessThan(busy / 10);
  });
});

describe("traffic on a public holiday", () => {
  it("is as quiet as a weekend's at the morning peak", () => {
    const working = new Traffic(street(), index, 2000);
    working.setConditions(null, null, PEAK);

    const holiday = new Traffic(street(), index, 2000);
    holiday.setConditions(null, null, PEAK, new Set(["2026-11-04"]));

    expect(holiday.count).toBeLessThan(working.count / 2);
  });
});

describe("traffic stepped at its own pace, car by car", () => {
  /** Three lanes each way at 100 for 2 km, the far end fading out. */
  function motorway() {
    const points: number[] = [];

    for (let x = 0; x <= 2000; x += 50) {
      points.push(ORIGIN[0] + x, ORIGIN[1], 0);
    }

    return new Roads(
      {
        flags: { tunnel: 1, bridge: 2, twoWay: 4 },
        junction: { joins: 1, leaves: 2 },
        links: [],
        legs: [],
        carriageways: {
          EAST: {
            road: "SH1",
            points,
            spans: [[0, 3, 6, 0, 100]],
            junctions: [],
            links: [],
            legs: [],
          },
        },
      },
      index
    );
  }

  const FRAME = 1 / 60;

  it("seeks visible runs in road order and covers drivers crossing the cache boundary", () => {
    const sim = new Traffic(motorway(), index, 2000);
    sim.setConditions(null, "jam", PEAK);
    const [flow] = sim.flows;

    const cars = (level: number) =>
      [...flow.visibleRanges(level)].flatMap(({ first, last }) =>
        flow.cars.slice(first, last)
      );

    expect(cars(NEAR_TRAFFIC)).toEqual(flow.cars);
    expect(cars(DISTANT_TRAFFIC)).toEqual([]);
    flow.seen.set([2, 2, 1, 1, 0, 0, 2, 0, 1, 2]);
    const distant = cars(DISTANT_TRAFFIC);
    const near = cars(NEAR_TRAFFIC);

    const inRun = (s: number, a: number, b: number, pad = 0) =>
      s > a * SECTION - pad && s <= b * SECTION + pad;

    expect(distant).toEqual(
      flow.cars.filter(
        ({ s }) => inRun(s, 0, 2) || inRun(s, 6, 7) || inRun(s, 9, 10)
      )
    );
    expect(near).toEqual(
      flow.cars.filter(({ s }) => inRun(s, 2, 4, 10) || inRun(s, 8, 9, 10))
    );

    // Drivers in the overlap are retained once, even when crossing
    // the section boundary before the next refresh.
    for (const car of distant) car.distantFrame = 1;
    const live = near.filter((car) => car.distantFrame !== 1);
    expect(live.length).toBeLessThan(near.length);
    expect(new Set([...distant, ...live]).size).toBe(
      distant.length + live.length
    );
  });

  it("turns into a lane, straightens and stays put when stopped", () => {
    const sim = new Traffic(motorway(), index, 2000);
    sim.setConditions(null, null, PEAK);
    const [flow] = sim.flows;
    const { road } = flow;
    const car = flow.cars.find((c) => c.lane === 0 && c.s > 400 && c.s < 600)!;

    const drawn = {
      road,
      s: 0,
      hint: -1,
      travel: 0,
      lateral: 0,
      rearLateral: 0,
      fade: 1,
    };

    const front = { x: 0, y: 0, z: 0 },
      back = { x: 0, y: 0, z: 0 };

    const start = car.lateral;
    car.lane = 1;
    expect(flow.occupies(car, 0)).toBe(true);
    expect(flow.occupies(car, 1)).toBe(true);
    car.v = 0;
    flow.clock = car.t + 0.2;
    flow.drawn(car, drawn);
    expect(drawn.lateral).toBe(start);
    expect(drawn.rearLateral).toBe(start);

    car.v = 25;
    flow.drawn(car, drawn);
    placeBumpers(drawn, car.length, front, back);
    expect(front.z).toBeGreaterThan(back.z);
    expect(back.z).toBeGreaterThan(start);
    expect(front.x - back.x).toBeCloseTo(car.length);
    expect(car.lateral).toBe(start);
    expect(car.rearLateral).toBe(start);

    // Run a full lane change across simulation steps as well as the
    // between-step prediction. Keep the road clear of other drivers.
    flow.clock = car.t;
    flow.cars = [car];
    vi.mocked(Math.random).mockReturnValue(0.5);

    for (let i = 0; i < 60; i++) sim.step(FRAME);
    expect(car.lateral).toBeGreaterThan(car.rearLateral);
    expect(car.rearLateral).toBeGreaterThan(start);

    for (let i = 0; i < 600; i++) sim.step(FRAME);
    flow.drawn(car, drawn);
    expect(drawn.lateral).toBe(road.laneCentre(0, 1));
    expect(drawn.rearLateral).toBe(drawn.lateral);
    expect(flow.occupies(car, 0)).toBe(false);

    // A car entering a new road must have a heading even at s = 0.
    drawn.s = 0;
    placeBumpers(drawn, car.length, front, back);
    expect(front.x - back.x).toBeCloseTo(car.length);
    expect(front.z).toBeCloseTo(back.z);
  });

  it("waits for space on the receiving road before crossing a merge", () => {
    const sim = traffic();
    const [ramp] = sim.flows;
    const [main] = traffic().flows;
    sim.flows.push(main);

    const car = ramp.cars[0],
      blocking = main.cars[0];

    ramp.cars = [car];
    main.cars = [blocking];
    ramp.into = { flow: main, s: 1000 };
    car.s = ramp.road.length - 0.15;
    car.v = 8;
    blocking.s = 1001;
    blocking.v = 0;

    for (let i = 0; i < 15; i++) sim.step(FRAME);
    expect(ramp.cars).toContain(car);
    expect(car.s).toBeLessThan(ramp.road.length);
    expect(car.v).toBe(0);
    main.cars = [];

    for (let i = 0; i < 60; i++) sim.step(FRAME);
    expect(main.cars).toContain(car);
    expect(car.s).toBeGreaterThanOrEqual(1000);
  });

  it("steps cars seen 20 times a second and the rest 4, spread over frames", () => {
    const sim = new Traffic(motorway(), index, 2000);
    sim.setConditions(null, null, PEAK);
    const [flow] = sim.flows;
    // The first half of the road out of view.
    flow.seen.fill(0, 0, flow.section(1000));
    const steps = new Map(flow.cars.map((car) => [car, 0]));
    const perFrame: number[] = [];

    for (let frame = 0; frame < 120; frame++) {
      const before = new Map(flow.cars.map((car) => [car, car.t]));
      sim.step(FRAME);
      let n = 0;

      for (const [car, t] of before) {
        if (car.t !== t) {
          steps.set(car, (steps.get(car) ?? 0) + 1);
          n++;
        }
      }

      perFrame.push(n);
    }

    const rate = (seen: boolean) => {
      const cars = [...steps].filter(
        ([car]) =>
          !car.off && car.s > 100 && car.s < 1900 && car.s >= 1000 === seen
      );

      return cars.reduce((sum, [, n]) => sum + n, 0) / cars.length / 2;
    };

    expect(rate(true)).toBeCloseTo(20, 0);
    expect(rate(false)).toBeCloseTo(4, 0);
    // No frame steps them all: a third or so at most, not every third frame.
    expect(Math.max(...perFrame.slice(10))).toBeLessThan(
      flow.cars.length * 0.5
    );
    expect(Math.min(...perFrame.slice(10))).toBeGreaterThan(0);
  });

  it("draws each car on smoothly between steps, into view and out", () => {
    const sim = new Traffic(motorway(), index, 2000);
    sim.setConditions(null, "jam", PEAK);
    const [flow] = sim.flows;

    const drawn = {
      road: null!,
      travel: 0,
      s: 0,
      lateral: 0,
      rearLateral: 0,
      fade: 0,
      hint: -1,
    };

    const last = new Map<object, { s: number; lateral: number }>();
    let worst = 0;
    let across = 0;

    for (let frame = 0; frame < 60 * 30; frame++) {
      // In and out of view every few seconds.
      flow.seen.fill(Math.floor(frame / 200) % 2);
      sim.step(FRAME);

      for (const car of flow.cars) {
        flow.drawn(car, drawn);
        const was = last.get(car);

        // Measure steady-state movement after the initial traffic settles.
        if (was && frame > 600 && drawn.s < 1990) {
          // Beyond its speed's travel in a frame, braking hard either side.
          const off = Math.abs(drawn.s - was.s - car.v * FRAME);
          worst = Math.max(worst, off);
          across = Math.max(across, Math.abs(drawn.lateral - was.lateral));
        }

        last.set(car, { s: drawn.s, lateral: drawn.lateral });
      }
    }

    // A car stepped at a quarter second lands within centimetres of where
    // it was drawn going.
    expect(worst).toBeLessThan(0.05);
    // Even at spawn and despawn the front is limited to lane-change speed.
    expect(across).toBeLessThan(1.6 * FRAME * 1.05);
  });

  it("never puts a car into the one ahead, seen or not", () => {
    for (const seen of [1, 0]) {
      const sim = new Traffic(motorway(), index, 2000);
      sim.setConditions(null, "jam", PEAK);
      const [flow] = sim.flows;
      flow.seen.fill(seen);
      let worst = 0;

      for (let frame = 0; frame < 60 * 60; frame++) {
        sim.step(FRAME);

        for (let lane = 0; lane < 3; lane++) {
          const cars = flow.cars
            .filter((c) => flow.occupies(c, lane))
            .map((c) => ({ s: flow.pos(c), length: c.length }))
            .sort((a, b) => b.s - a.s);

          for (let i = 1; i < cars.length; i++) {
            const gap = cars[i - 1].s - cars[i - 1].length - cars[i].s;
            worst = Math.min(worst, gap);
          }
        }
      }

      expect(worst).toBeGreaterThan(-0.5);
    }
  });
});
