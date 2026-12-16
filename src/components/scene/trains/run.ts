import { Euler, Quaternion, Vector3 } from "three/webgpu";
import { nztmToWorld, TileIndex } from "../terrain/manifest";
import { random } from "../landmarks/common";
import type { Line } from "../../../lib/trains";
import { Point, RailNetwork, Snap } from "./network";
import {
  fitPace,
  HAULED_LIMITS,
  MATANGI_LIMITS,
  type Pace,
  paceDistance,
  paceTime,
} from "./pace";
import type { Train } from "./useTrains";

// A train's run along the tracks: matched to them from its fixes, with the
// cars it's made up of.

/** No train goes faster than this, m/s: bounds the search between fixes. */
const TOP_SPEED = 45;

/** Track found beyond the first and last fixes, for cars to stand on, m. */
const EXTEND = 120;

/**
 * Track found on past the last fix, m: for a level crossing to know a
 * train's coming (see crossingWatch.ts), and for it to run on along until
 * the next fix comes in (see pace.ts). Through the Tawa tunnels the feed
 * hears nothing from a train for two to four minutes (replays, 2026-11-25).
 */
const AHEAD = 5000;

/** Fixes this far apart, m, say which way a train's going. */
const MOVED = 20;

/** Tracks considered for each fix, nearest first. */
const CANDIDATES = 4;

/**
 * What a metre of detour between fixes costs, against a metre of distance
 * from a fix: trains go the short way.
 */
const DETOUR = 0.2;

/** A vehicle in a consist: size in m, and its grey. */
interface Car {
  length: number;
  width: number;
  height: number;
  tint: number;
}

// Sizes are near enough, not drawn from the stock's specs.
/** A car of a Matangi (FP/FT) unit, which run in pairs. */
export const MATANGI: Car = {
  length: 20.7,
  width: 2.75,
  height: 3.75,
  tint: 0xd8d8d8,
};

/** The Wairarapa Connection's carriages and the locomotive hauling them. */
export const CARRIAGE: Car = {
  length: 22,
  width: 2.8,
  height: 3.6,
  tint: 0x8e8e8e,
};

export const LOCOMOTIVE: Car = {
  length: 17,
  width: 2.75,
  height: 3.85,
  tint: 0x3a3a3a,
};

/** Between cars, m. */
export const GAP = 0.8;

/** Weekday rush hours, NZ time: when the longest trains run. */
export function isPeak(date: Date) {
  const parts = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)!.value;

  if (["Sat", "Sun"].includes(get("weekday"))) return false;
  const minutes = Number(get("hour")) * 60 + Number(get("minute"));

  return (
    (minutes >= 7 * 60 && minutes < 9 * 60) ||
    (minutes >= 16 * 60 && minutes < 18.5 * 60)
  );
}

/**
 * What a line's trains are made up of. Metlink doesn't say, so these are
 * typical: Kāpiti and Hutt trains two Matangi units long, three at the
 * peaks; Melling and Johnsonville one; the Wairarapa a locomotive and six.
 */
function consist(line: Line, peak: boolean): Car[] {
  switch (line) {
    case "WRL":
      return [LOCOMOTIVE, ...Array(6).fill(CARRIAGE)];
    case "MEL":
    case "JVL":
      return [MATANGI, MATANGI];
    default:
      return Array(peak ? 6 : 4).fill(MATANGI);
  }
}

/**
 * A train's way along the tracks: points with their distance along it, from
 * the first fix (0), and the times it passed them; NaN beyond its fixes.
 */
export interface Run {
  train: Train;
  cars: Car[];
  length: number;
  points: Point[];
  s: number[];
  times: number[];
  /** Distance along and time, seconds since the scene clock's epoch, of each fix. */
  fixes: { s: number; time: number }[];
  /** How far through lighting-up its crew switch on, 0..1. */
  switchOn: number;
  /**
   * How it's driven from fix to fix (see pace.ts), once it's been fitted;
   * without, it's drawn straight from one to the next.
   */
  pace?: Pace;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Unit world x/z from a to b, or null if they're too close to say. */
function direction(
  [ax, az]: number[],
  [bx, bz]: number[],
  least = 0.5
): [number, number] | null {
  const length = Math.hypot(bx - ax, bz - az);

  return length > least ? [(bx - ax) / length, (bz - az) / length] : null;
}

/** Length of a way along the tracks. */
function lengthOf(route: Point[]) {
  let length = 0;

  for (let k = 1; k < route.length; k++) {
    const [ax, ay, az] = route[k - 1];
    const [bx, by, bz] = route[k];
    length += Math.hypot(bx - ax, by - ay, bz - az);
  }

  return length;
}

/** World x/z of a point on the tracks. */
const flat = ([x, , z]: Point) => [x, z];

/** The way between two fixes: as found before, or by `find`. */
export type Routes = (
  key: string,
  find: () => Point[] | null
) => Point[] | null;

/** Follows a train along the tracks from fix to fix. */
export function follow(...args: Parameters<typeof followSteps>): Run | null {
  const steps = followSteps(...args);
  let step = steps.next();

  while (!step.done) step = steps.next();

  return step.value;
}

/** Pause between path searches. One long gap in the feed can require
 * sixteen searches through the rail yard for a single pair of fixes. */
export function* followSteps(
  train: Train,
  network: RailNetwork,
  index: TileIndex,
  epoch: number,
  routes: Routes,
  peak: boolean
): Generator<void, Run | null> {
  const fixes = train.trail.map(([e, n, time]) => [
    ...nztmToWorld(index.manifest, e, n),
    (time - epoch) / 1000,
  ]);

  const bearing: [number, number] | null =
    train.bearing === null
      ? null
      : [Math.sin(radians(train.bearing)), -Math.cos(radians(train.bearing))];

  // Where on the tracks each fix could be, going the way the fixes either
  // side say.
  const options = fixes.map(([x, z], i) =>
    network
      .candidates(
        x,
        z,
        direction(fixes[i - 1] ?? fixes[i], fixes[i + 1] ?? fixes[i], MOVED) ??
          (i === fixes.length - 1 ? bearing : null)
      )
      .slice(0, CANDIDATES)
  );

  // The likeliest way through them (Viterbi): close to each fix, without
  // detours between. Where no way between fixes is one a train could take,
  // it starts again.
  interface Step {
    cost: number;
    /** Which of the previous fix's candidates it came from. */
    from: number;
    route: Point[] | null;
  }

  const steps: Step[][] = [];
  let begin = -1;
  let previous = -1;

  for (const [i, here] of options.entries()) {
    steps.push([]);

    if (!here.length) continue;

    const fresh = () => {
      steps[i] = here.map(({ score }) => ({
        cost: score,
        from: -1,
        route: null,
      }));
      begin = previous = i;
    };

    if (previous < 0) {
      fresh();
      continue;
    }

    const limit =
      TOP_SPEED * Math.max(fixes[i][2] - fixes[previous][2], 1) + 300;

    for (const { snap, score } of here) {
      let best: Step = { cost: Infinity, from: -1, route: null };

      for (const [k, step] of steps[previous].entries()) {
        const a = options[previous][k].snap;

        const route = routes(`${a.edge}:${a.t}>${snap.edge}:${snap.t}`, () =>
          network.route(a, snap, limit)
        );

        yield;

        if (!route) continue;
        const detour = lengthOf(route) - Math.hypot(snap.x - a.x, snap.z - a.z);
        const cost = step.cost + score + detour * DETOUR;

        if (cost < best.cost) best = { cost, from: k, route };
      }

      steps[i].push(best);
    }

    if (steps[i].every(({ cost }) => cost === Infinity)) fresh();
    previous = i;
  }

  if (previous < 0) return null;

  // Back from the best place for the latest fix.
  const chain: { i: number; snap: Snap; route: Point[] | null }[] = [];

  let k = steps[previous].reduce(
    (best, step, c) => (step.cost < steps[previous][best].cost ? c : best),
    0
  );

  for (let i = previous; i >= begin; i--) {
    if (!steps[i].length) continue;
    const step = steps[i][k];
    chain.unshift({ i, snap: options[i][k].snap, route: step.route });

    if (step.from < 0) break;
    k = step.from;
  }

  const first = chain[0].snap;
  const last = chain[chain.length - 1].snap;
  const points: Point[] = [[first.x, first.y, first.z]];
  const s = [0];
  const times = [fixes[chain[0].i][2]];
  const at: Run["fixes"] = [{ s: 0, time: times[0] }];

  for (const { i, route } of chain.slice(1)) {
    const before = at[at.length - 1];
    const time = fixes[i][2];
    const from = s[s.length - 1];
    const total = lengthOf(route!);
    let along = from;

    for (const [k, p] of route!.slice(1).entries()) {
      along += Math.hypot(
        p[0] - route![k][0],
        p[1] - route![k][1],
        p[2] - route![k][2]
      );
      points.push(p);
      s.push(along);
      // It's taken to have kept a steady pace between fixes.
      times.push(
        total > 0
          ? before.time + ((along - from) / total) * (time - before.time)
          : time
      );
    }

    at.push({ s: along, time });
  }

  // Track either side of the fixes, for the cars to stand on, and further
  // ahead, for what the train's coming to.
  const forward = direction(
    flat(points[points.length - 2] ?? points[0]),
    flat(points[points.length - 1])
  ) ??
    bearing ?? [1, 0];

  const backward = direction(flat(points[1] ?? points[0]), flat(points[0])) ?? [
    -forward[0],
    -forward[1],
  ];

  const behind = network.extend(first, backward, EXTEND).slice(1);
  const ahead = network.extend(last, forward, AHEAD).slice(1);
  const end = s[s.length - 1];
  let back = 0;
  behind.forEach((p, k) => {
    const q = k ? behind[k - 1] : points[0];
    back -= Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    points.unshift(p);
    s.unshift(back);
    times.unshift(NaN);
  });
  let on = end;

  for (const p of ahead) {
    const [qx, qy, qz] = points[points.length - 1];
    on += Math.hypot(p[0] - qx, p[1] - qy, p[2] - qz);
    points.push(p);
    s.push(on);
    times.push(NaN);
  }

  const cars = consist(train.line, peak);
  const id = Number(train.id) || train.id.length;

  return {
    train,
    cars,
    length: cars.reduce((sum, car) => sum + car.length + GAP, -GAP),
    points,
    s,
    times,
    fixes: at,
    switchOn: random(id) * 0.6,
  };
}

/** Where a run is `distance` along: on its track, clamped to its ends. */
export function pointAt(
  { points, s }: Pick<Run, "points" | "s">,
  distance: number,
  out: Vector3
) {
  if (distance <= s[0]) return out.set(...points[0]);
  const n = s.length - 1;

  if (distance >= s[n]) return out.set(...points[n]);
  let lo = 0;
  let hi = n;

  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;

    if (s[mid] <= distance) lo = mid;
    else hi = mid;
  }

  const t = (distance - s[lo]) / (s[hi] - s[lo] || 1);
  const [ax, ay, az] = points[lo];
  const [bx, by, bz] = points[hi];

  return out.set(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t);
}

const euler = new Euler(0, 0, 0, "YXZ");

/**
 * Turns a car (nose on +z) to face `along`, back to front: heading, then
 * pitch up or down the grade, never rolled. The shortest arc from +z rolls a
 * car heading -z on a grade onto its side.
 */
export function orient(along: Vector3, out: Quaternion) {
  const level = Math.hypot(along.x, along.z);

  if (level < 1e-6) return out.identity();

  return out.setFromEuler(
    euler.set(-Math.atan2(along.y, level), Math.atan2(along.x, along.z), 0)
  );
}

/**
 * How far along its run a train is at `time`, seconds since the epoch: as
 * its pace has it, or else straight between its fixes.
 */
export function distanceAt(
  { fixes, pace }: Pick<Run, "fixes" | "pace">,
  time: number
) {
  if (pace) return paceDistance(pace, time);

  if (time <= fixes[0].time) return fixes[0].s;

  for (let k = 1; k < fixes.length; k++) {
    const a = fixes[k - 1];
    const b = fixes[k];

    if (time <= b.time) {
      return a.s + ((time - a.time) / (b.time - a.time || 1)) * (b.s - a.s);
    }
  }

  return fixes[fixes.length - 1].s;
}

/** A station this far from a run's track, m, is on it. */
const ON_LINE = 40;

/**
 * How far along a run each station it goes through is, in order: where
 * its track passes nearest each of `stations` (world x/z) within ON_LINE.
 */
export function stationsAlong(
  { points, s }: Pick<Run, "points" | "s">,
  stations: [number, number][]
) {
  const along: number[] = [];

  for (const [x, z] of stations) {
    let nearest = ON_LINE;
    let at = NaN;

    for (let k = 1; k < points.length; k++) {
      const [ax, , az] = points[k - 1];
      const [bx, , bz] = points[k];
      const dx = bx - ax;
      const dz = bz - az;

      if (
        Math.min(ax, bx) - x > nearest ||
        x - Math.max(ax, bx) > nearest ||
        Math.min(az, bz) - z > nearest ||
        z - Math.max(az, bz) > nearest
      ) {
        continue;
      }

      const t = Math.min(
        Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0),
        1
      );

      const off = Math.hypot(ax + dx * t - x, az + dz * t - z);

      if (off < nearest) {
        nearest = off;
        at = s[k - 1] + (s[k] - s[k - 1]) * t;
      }
    }

    if (!Number.isNaN(at)) along.push(at);
  }

  return along.sort((a, b) => a - b);
}

/** A train stands this far short of the end of its track, m. */
const BUFFER = 5;

/**
 * Its trail's laid this far past the time it's drawn at, s: as far as it
 * gets before the next poll, and more, but not the whole of the way it's
 * guessed it'll go.
 */
const TRAIL_AHEAD = 30;

/**
 * The same train's distances along `run` less those along `before`, by a
 * fix both have; null if they've none in common. Fixes' times can differ
 * by the clock's skew between polls.
 */
export function shiftBetween(
  before: Run["fixes"],
  run: Run["fixes"]
): number | null {
  for (let i = run.length - 1; i >= 0; i--) {
    const same = before.find(({ time }) => Math.abs(time - run[i].time) < 2);

    if (same) return run[i].s - same.s;
  }

  return null;
}

/**
 * Fits a run's pace (see pace.ts), going on from `before`, the same
 * train's run as it was, where it's been drawn to by `now`; and times its
 * points by it, for its trail. `stations` are world x/z.
 */
export function drive(
  run: Run,
  stations: [number, number][],
  before: Run | undefined,
  now: number
) {
  const course = {
    fixes: run.fixes,
    stations: stationsAlong(run, stations),
    end: run.s[run.s.length - 1] - run.length / 2 - BUFFER,
  };

  const shift = before?.pace ? shiftBetween(before.fixes, run.fixes) : null;

  const pace = fitPace(
    course,
    run.train.line === "WRL" ? HAULED_LIMITS : MATANGI_LIMITS,
    before?.pace && shift !== null
      ? { pace: before.pace, shift, now }
      : undefined
  );

  if (!pace) return;
  run.pace = pace;
  run.times = run.s.map((along) => {
    const time = paceTime(pace, along);

    return time <= now + TRAIL_AHEAD ? time : NaN;
  });
}
