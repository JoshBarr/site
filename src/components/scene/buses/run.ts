import { nztmToWorld, TileIndex } from "../terrain/manifest";
import type { HeightQuery } from "../terrain/Terrain";
import { random } from "../landmarks/common";
import type { OnRoad, Roads } from "../traffic/roads";
import type { Asphalt } from "../traffic/surface";
import type { Point } from "../trains/network";
import { easedTimes, easeSlopes } from "./ease";
import { BusRoutes, IndexedShape, Projection, Shape } from "./routes";
import { keepLeft } from "./side";
import type { Bus } from "./useBuses";

// A bus's run along its route: its fixes put on the roads its trip drives,
// with when it passed each point between them.

/** No bus goes faster than this, m/s: bounds how far on a fix can be. */
const TOP_SPEED = 30;

/** A fix further than this from a route, m, isn't on it. */
const RADIUS = 60;

/**
 * A route the fixes lie further than this from on average, m, isn't the
 * one the bus is driving: it's on a detour, or the route's changed.
 */
const OFF_ROUTE = 25;

/**
 * A fix this far back along the route from the last, m, is GPS wander:
 * the bus is held where it was. Any further and it's a fresh start.
 */
const WANDER = 25;

/** Added to a place on the route that runs against a bus's bearing, m. */
const AGAINST = 40;

/** Places on the route tried for the first fix, nearest first. */
const STARTS = 3;

/** Route either side of the fixes, for the bus to stand on, m. */
const EXTEND = 10;

/**
 * Eased between its fixes (ease.ts), a bus's trail is timed at points no
 * further apart than this, m: the trail's time runs straight between
 * them, so its head then keeps within about 5 m of the bus's middle,
 * inside the bus (measured). Route points are 11 m apart on average, but far
 * further on a steady grade.
 */
const TRAIL_STEP = 20;

/**
 * Off the middle of the road, m: about half a lane. A route's shape is the
 * road's centreline, the same both ways, so without it buses going
 * opposite ways drive through each other. NZ drives on the left.
 */
export const KEEP_LEFT = 1.6;

/**
 * On a highway, a bus keeps to the kerb lane, moving over to it and back
 * at most this far sideways a metre along.
 */
const TO_KERB = 1 / 15;

/**
 * A bus's way along the roads: points with their distance along, and when
 * it got to and left each one (they differ only where it stopped); NaN
 * beyond its fixes.
 */
export interface Run {
  bus: Bus;
  /** Where its sign says it's going; empty when the timetable doesn't say. */
  destination: string;
  /** Straight between its fixes, over whatever's there. */
  offRoute: boolean;
  points: Point[];
  s: number[];
  arrived: number[];
  left: number[];
  /** Distance along and time, seconds since the scene clock's epoch, of each fix. */
  fixes: { s: number; time: number }[];
  /**
   * The slope at each fix of the curve it's eased along between them
   * (ease.ts), m/s; null when it's drawn straight from fix to fix.
   */
  slopes: number[] | null;
  /** How far through lighting-up its driver switches on, 0..1. */
  switchOn: number;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Fixes as world x/z and seconds since the epoch. */
type Fix = [number, number, number];

/**
 * Where on `shape` each fix is, going only forward, and how far the fixes
 * are from it on average; null if they aren't on it. Starts from whichever
 * pass by the first fix fits the rest best.
 */
function match(
  shape: IndexedShape,
  fixes: Fix[],
  bearing: [number, number] | null
) {
  let best: { s: number[]; cost: number; from: number } | null = null;

  // Where each fix could be on it, found once: every start asks again.
  const places: (Projection[] | undefined)[] = [];

  const near = (i: number) =>
    (places[i] ??= shape.near(fixes[i][0], fixes[i][1], RADIUS));

  const starts = near(0).slice(0, STARTS);

  for (const start of starts) {
    const s = [start.s];

    let cost =
      start.distance +
      (bearing && start.along[0] * bearing[0] + start.along[1] * bearing[1] < 0
        ? AGAINST
        : 0);

    let from = 0;

    for (let i = 1; i < fixes.length; i++) {
      const time = fixes[i][2];
      const last = s[s.length - 1];
      const reach = TOP_SPEED * Math.max(time - fixes[i - 1][2], 1) + RADIUS;

      const here = near(i).find(
        (p) => p.s > last - WANDER && p.s < last + reach
      );

      if (!here) {
        // Somewhere it couldn't have got to: start again from here, if
        // it's on the route at all.
        const fresh = near(i)[0];

        if (!fresh) return null;
        s.length = 0;
        s.push(fresh.s);
        cost = fresh.distance;
        from = i;
        continue;
      }

      s.push(Math.max(here.s, last));
      cost += here.distance;
    }

    const mean = cost / s.length;

    if (!best || mean < best.cost) best = { s, cost: mean, from };
  }

  return best;
}

/** Off its route, a bus is put on the ground this often between fixes, m. */
const OFF_ROUTE_STEP = 8;

/** A straight way through the fixes, for a bus off its route. */
function straight(
  fixes: Fix[],
  bearing: [number, number] | null,
  heightAt: HeightQuery
): { shape: Shape; s: number[] } | null {
  const points: Point[] = [];

  for (const [x, z] of fixes) {
    const last = points[points.length - 1];

    if (last && Math.hypot(x - last[0], z - last[2]) < 1) continue;
    const y = heightAt(x, z);

    if (y === undefined) return null;

    // Up and down with the ground on the way, wherever it's known.
    const steps = last
      ? Math.ceil(Math.hypot(x - last[0], z - last[2]) / OFF_ROUTE_STEP)
      : 0;

    for (let k = 1; k < steps; k++) {
      const px = last[0] + ((x - last[0]) * k) / steps;
      const pz = last[2] + ((z - last[2]) * k) / steps;
      const py = heightAt(px, pz);

      if (py !== undefined) points.push([px, Math.max(py, 0), pz]);
    }

    points.push([x, Math.max(y, 0), z]);
  }

  // Ahead and behind, so it has a way to face.
  const [ax, , az] = points[Math.max(points.length - 2, 0)];
  const [bx, by, bz] = points[points.length - 1];
  const length = Math.hypot(bx - ax, bz - az);

  const [dx, dz] =
    length > 1 ? [(bx - ax) / length, (bz - az) / length] : (bearing ?? [1, 0]);

  const [fx, fy, fz] = points[0];
  const back: Point | null = points.length > 1 ? null : [fx - dx, fy, fz - dz];

  const all: Point[] = [
    ...(back ? [back] : []),
    ...points,
    [bx + dx, by, bz + dz],
  ];

  const s = [0];

  for (let i = 1; i < all.length; i++) {
    const [px, py, pz] = all[i - 1];
    const [qx, qy, qz] = all[i];
    s.push(s[i - 1] + Math.hypot(qx - px, qy - py, qz - pz));
  }

  // Each fix at its own point: after the one put behind, if there is one.
  const fixesAt: number[] = [];
  let k = back ? 1 : 0;

  for (const [x, z] of fixes) {
    while (
      k < all.length - 2 &&
      Math.hypot(x - all[k][0], z - all[k][2]) >= 1
    ) {
      k++;
    }

    fixesAt.push(s[k]);
  }

  return { shape: { points: all, s }, s: fixesAt };
}

/** The first of `s`, which rises, past `d`: how many aren't. */
function after(s: number[], d: number) {
  let lo = 0;
  let hi = s.length;

  while (lo < hi) {
    const mid = (lo + hi) >> 1;

    if (s[mid] <= d) lo = mid + 1;
    else hi = mid;
  }

  return lo;
}

/** How many of `s`, which rises, come before `d`. */
function before(s: number[], d: number) {
  let lo = 0;
  let hi = s.length;

  while (lo < hi) {
    const mid = (lo + hi) >> 1;

    if (s[mid] < d) lo = mid + 1;
    else hi = mid;
  }

  return lo;
}

/** Where `shape` is at distance `d` along it. */
function pointOn({ points, s }: Shape, d: number): Point {
  if (d <= 0) return points[0];
  const n = s.length - 1;

  if (d >= s[n]) return points[n];
  let lo = 0;
  let hi = n;

  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;

    if (s[mid] <= d) lo = mid;
    else hi = mid;
  }

  const t = (d - s[lo]) / (s[hi] - s[lo] || 1);
  const [ax, ay, az] = points[lo];
  const [bx, by, bz] = points[hi];

  return [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
}

/**
 * `run` moved over into the kerb lane wherever it's on one of the highways
 * `roads` has (which a route's shape, down the middle, puts it astride
 * lanes of), easing over and back.
 */
export function keepToKerb<T extends Pick<Run, "points" | "s">>(
  run: T,
  roads: Roads
): T {
  const { points, s } = run;
  const n = points.length;

  const left = points.map(([x, y, z], i) => {
    const [ax, , az] = points[Math.max(i - 1, 0)];
    const [bx, , bz] = points[Math.min(i + 1, n - 1)];
    const length = Math.hypot(bx - ax, bz - az);

    if (length < 1e-3) return 0;
    const right = roads.toKerb(x, y, z, (bx - ax) / length, (bz - az) / length);

    return Number.isNaN(right) ? 0 : -right;
  });

  if (left.every((by) => by === 0)) return run;

  // Over gradually once on, and back once off: no further a metre along
  // than TO_KERB.
  for (let i = 1; i < n; i++) {
    const most = (s[i] - s[i - 1]) * TO_KERB;
    left[i] = Math.min(
      Math.max(left[i], left[i - 1] - most),
      left[i - 1] + most
    );
  }

  return { ...run, points: keepLeft(points, left) };
}

/**
 * Follows a bus along its route from fix to fix, or straight between them
 * if it's off every way its route goes; eased through its fixes unless
 * `eased` is false.
 */
export function follow(
  bus: Bus,
  routes: BusRoutes,
  index: TileIndex,
  epoch: number,
  heightAt: HeightQuery | null,
  eased = true
): Run | null {
  // Nothing to place it by.
  if (!bus.trail.length) return null;

  let fixes: Fix[] = bus.trail.map(([e, n, time]) => [
    ...nztmToWorld(index.manifest, e, n),
    (time - epoch) / 1000,
  ]);

  const bearing: [number, number] | null =
    bus.bearing === null
      ? null
      : [Math.sin(radians(bus.bearing)), -Math.cos(radians(bus.bearing))];

  let found: { shape: Shape; s: number[] } | null = null;
  let cost = OFF_ROUTE;
  let start = 0;

  /** Which of the route's shapes it's on, if any. */
  let taken: number | undefined;

  for (const [k, shape] of routes
    .shapesFor(bus.route, bus.direction)
    .entries()) {
    const m = match(shape, fixes, bearing);

    if (m && m.cost < cost) {
      cost = m.cost;
      found = { shape, s: m.s };
      start = m.from;
      taken = k;
    }
  }

  const destination = routes.destinationOf(bus.route, bus.direction, taken);

  // Fixes from before a fresh start are left behind.
  fixes = fixes.slice(start);

  const offRoute = !found;

  if (!found) {
    if (!heightAt) return null;
    found = straight(fixes, bearing, heightAt);

    if (!found) return null;
  }

  const { shape, s: at } = found;
  const end = shape.s[shape.s.length - 1];
  const from = Math.max(at[0] - EXTEND, 0);
  const to = Math.min(at[at.length - 1] + EXTEND, end);

  // The route's own points between, and one at each fix, so each fix's
  // time lands on a point.
  const along = [
    from,
    ...shape.s.slice(after(shape.s, from), before(shape.s, to)),
    ...at,
    to,
  ].sort((a, b) => a - b);

  const s = along.filter((d, i) => i === 0 || d - along[i - 1] > 0.01);
  const times = fixes.map(([, , time]) => time);
  const last = at.length - 1;
  const timed = at.map((d, k) => ({ s: d, time: times[k] }));

  if (eased) {
    // Its trail timed often enough to keep up with it.
    const slopes = easeSlopes(timed);

    const often: number[] = [];

    s.forEach((d, i) => {
      const gap = i ? d - s[i - 1] : 0;
      const more = Math.ceil(gap / TRAIL_STEP) - 1;

      for (let k = 0; k < more; k++) {
        often.push(s[i - 1] + (gap * (k + 1)) / (more + 1));
      }

      often.push(d);
    });

    return {
      ...ran(bus, shape, often),
      destination,
      offRoute,
      ...easedTimes(timed, slopes, often),
      fixes: timed,
      slopes,
    };
  }

  // It's taken to have kept a steady pace between fixes.
  const arrived = s.map((d) => {
    if (d < at[0] - 0.01 || d > at[last] + 0.01) return NaN;
    const k = at.findIndex((a) => a >= d - 0.01);

    if (k <= 0) return times[0];

    return (
      times[k - 1] +
      ((d - at[k - 1]) / (at[k] - at[k - 1])) * (times[k] - times[k - 1])
    );
  });

  const left = s.map((d) => {
    if (d < at[0] - 0.01 || d > at[last] + 0.01) return NaN;
    let k = last;

    while (k > 0 && at[k] > d + 0.01) k--;

    if (k === last) return times[last];

    return (
      times[k] +
      ((d - at[k]) / (at[k + 1] - at[k] || 1)) * (times[k + 1] - times[k])
    );
  });

  return {
    ...ran(bus, shape, s),
    destination,
    offRoute,
    arrived,
    left,
    fixes: timed,
    slopes: null,
  };
}

const under: OnRoad = { carriageway: 0, s: 0, lateral: 0, i: 0 };

/**
 * How high the road is as it's drawn at `x`, `z`, under a bus heading `dx`,
 * `dz` (a unit vector) that only knows the ground there, `y`: a highway going
 * its way, or else the street; the ground again where there's neither.
 */
export function roadAt(
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  highways: Pick<Roads, "find" | "carriageways"> | null | undefined,
  streets: Pick<Asphalt, "height"> | null
) {
  if (highways?.find(x, y, z, dx, dz, under)) {
    const { s, y: up } = highways.carriageways[under.carriageway];
    const { i } = under;
    const t = (under.s - s[i]) / (s[i + 1] - s[i] || 1);

    return up[i] + (up[i + 1] - up[i]) * t;
  }

  return streets?.height(x, z, y) ?? y;
}

/** The way a bus goes along `shape`, through distances `s` along it. */
function ran(bus: Bus, shape: Shape, s: number[]) {
  const id = Number(bus.id) || bus.id.length;

  return {
    bus,
    points: keepLeft(
      s.map((d) => pointOn(shape, d)),
      KEEP_LEFT
    ),
    s,
    switchOn: random(id) * 0.6,
  };
}
