import { nztmToWorld, TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { Point } from "../trains/network";
import { pullInAtStops } from "./side";

// Metlink's bus routes, from public/buses/routes.json (built by
// scripts/buses/build_routes.mjs, and settled on the roads as they're drawn by
// scripts/buses/settle.ts): the roads each route's trips drive, as polylines a
// bus can be put on and run along, without a road network.

const BUSES_URL = process.env.NEXT_PUBLIC_BUSES_URL ?? "/buses";

export interface RoutesFile {
  chains: number[][];
  /**
   * Up and down each chain: how far along (decimetres), how high a bus going
   * its way is there (centimetres, before the terrain's vertical scale), and
   * how much higher one coming back, over in the other lane. Each a step from
   * the last.
   */
  heights: number[][];
  shapes: number[][];
  /** What the fronts of buses say, each once. */
  headsigns?: string[];
  routes: Record<
    string,
    {
      name: string;
      directions: number[][];
      /** Each way, each shape's headsign: places in `headsigns`, -1 for none. */
      headsigns?: number[][];
      /** Each way, the headsign most of its trips show. */
      usual?: number[];
    }
  >;
}

/** Grid cell for finding a shape's segments near a point, m. */
const CELL = 50;

/**
 * A grid cell's key: the scene's a few hundred cells across, about its
 * middle, so two cells never share one.
 */
const cell = (gx: number, gz: number) => (gx + 32768) * 65536 + (gz + 32768);

/** A way a route's trips go: world points, and the distance along at each. */
export interface Shape {
  points: Point[];
  s: number[];
}

/** A place a point could be on a shape. */
export interface Projection {
  /** Distance along the shape. */
  s: number;
  /** From the point, m, across the ground. */
  distance: number;
  /** Unit world x/z the shape runs, there. */
  along: [number, number];
}

/**
 * The middle of the road along each of the file's chains: world x and z, in
 * turn. They're NZTM decimetres there, each point a step from the last and
 * each chain's first from the first of the chain before.
 */
export function chainLines(
  { chains }: Pick<RoutesFile, "chains">,
  { manifest }: TileIndex
) {
  let first = [0, 0];

  return chains.map((steps) => {
    const line: number[] = [];
    let [e, n] = first;

    for (let k = 0; k < steps.length; k += 2) {
      e += steps[k];
      n += steps[k + 1];

      if (!k) first = [e, n];
      line.push(...nztmToWorld(manifest, e / 10, n / 10));
    }

    return line;
  });
}

/** A chain's height is given at one of its points if it's this near, m. */
const AT_POINT = 0.06;

/**
 * A chain from its line and its `heights`, with a point wherever either has
 * one: as a bus going its way has it, or coming `back`.
 */
export function layChain(line: number[], heights: number[], back: boolean) {
  const at: number[] = [];
  const up: number[] = [];
  let [d, y, over] = [0, 0, 0];

  for (let k = 0; k < heights.length; k += 3) {
    d += heights[k];
    y += heights[k + 1];
    over += heights[k + 2];
    at.push(d / 10);
    up.push(((back ? y + over : y) / 100) * VERTICAL_SCALE);
  }

  const points: Point[] = [];
  let s = 0;
  let next = 0;

  for (let i = 0; i < line.length; i += 2) {
    const [x, z] = [line[i], line[i + 1]];
    const [ax, az] = i ? [line[i - 2], line[i - 1]] : [x, z];
    const length = Math.hypot(x - ax, z - az);

    for (; at[next] < s + length - AT_POINT; next++) {
      const t = (at[next] - s) / length;

      if (at[next] > s + AT_POINT)
        points.push([ax + (x - ax) * t, up[next], az + (z - az) * t]);
    }

    s += length;
    // Between the heights either side of it, or the last there is.
    const b = Math.min(next, at.length - 1);
    const a = Math.max(b - 1, 0);
    const t = Math.min((s - at[a]) / (at[b] - at[a] || 1), 1);
    points.push([x, up[a] + (up[b] - up[a]) * t, z]);
  }

  return back ? points.reverse() : points;
}

/** A shape with its segments in a grid, for finding where points are on it. */
export class IndexedShape implements Shape {
  readonly points: Point[];
  readonly s: number[];
  private grid = new Map<number, number[]>();
  /** The search each segment was last looked at in: once each a search. */
  private looked: Uint32Array;
  private search = 0;

  constructor(points: Point[]) {
    this.points = points;
    this.s = [0];
    this.looked = new Uint32Array(points.length);

    for (let i = 1; i < points.length; i++) {
      const [ax, ay, az] = points[i - 1];
      const [bx, by, bz] = points[i];
      this.s.push(this.s[i - 1] + Math.hypot(bx - ax, by - ay, bz - az));

      for (
        let gx = Math.floor(Math.min(ax, bx) / CELL);
        gx <= Math.floor(Math.max(ax, bx) / CELL);
        gx++
      ) {
        for (
          let gz = Math.floor(Math.min(az, bz) / CELL);
          gz <= Math.floor(Math.max(az, bz) / CELL);
          gz++
        ) {
          const key = cell(gx, gz);
          const held = this.grid.get(key);

          if (held) held.push(i - 1);
          else this.grid.set(key, [i - 1]);
        }
      }
    }
  }

  get length() {
    return this.s[this.s.length - 1];
  }

  /**
   * Where a point could be on the shape, within `radius` across the ground:
   * the nearest place on each pass the shape makes by it, nearest first.
   */
  near(x: number, z: number, radius: number): Projection[] {
    const found: Projection[] = [];
    const { looked } = this;
    const search = ++this.search;

    for (
      let gx = Math.floor((x - radius) / CELL);
      gx <= Math.floor((x + radius) / CELL);
      gx++
    ) {
      for (
        let gz = Math.floor((z - radius) / CELL);
        gz <= Math.floor((z + radius) / CELL);
        gz++
      ) {
        const held = this.grid.get(cell(gx, gz));

        if (!held) continue;

        for (const i of held) {
          if (looked[i] === search) continue;
          looked[i] = search;
          const [ax, , az] = this.points[i];
          const [bx, , bz] = this.points[i + 1];
          const dx = bx - ax;
          const dz = bz - az;
          const length = Math.hypot(dx, dz);

          if (length < 1e-6) continue;

          const t = Math.min(
            Math.max(((x - ax) * dx + (z - az) * dz) / length ** 2, 0),
            1
          );

          const distance = Math.hypot(x - ax - dx * t, z - az - dz * t);

          if (distance > radius) continue;
          found.push({
            s: this.s[i] + (this.s[i + 1] - this.s[i]) * t,
            distance,
            along: [dx / length, dz / length],
          });
        }
      }
    }

    // Neighbouring segments find the same place: keep the nearest of each
    // run along the shape.
    found.sort((a, b) => a.s - b.s);
    const passes: Projection[] = [];

    for (const p of found) {
      const last = passes[passes.length - 1];

      if (last && p.s - last.s < radius * 2) {
        if (p.distance < last.distance) passes[passes.length - 1] = p;
      } else passes.push(p);
    }

    return passes.sort((a, b) => a.distance - b.distance);
  }
}

export class BusRoutes {
  private lines: number[][];
  private heights: number[][];
  /** Each chain as it's driven, by its number, negative coming back. */
  private chains = new Map<number, Point[]>();
  private encoded: number[][];
  private shapes = new Map<number, IndexedShape>();
  private routes: RoutesFile["routes"];
  private headsigns: string[];

  constructor(file: RoutesFile, index: TileIndex) {
    this.lines = chainLines(file, index);
    this.heights = file.heights;
    this.encoded = file.shapes;
    this.routes = file.routes;
    this.headsigns = file.headsigns ?? [];
  }

  private chain(ref: number) {
    let chain = this.chains.get(ref);

    if (!chain) {
      const i = Math.abs(ref) - 1;
      chain = layChain(this.lines[i], this.heights[i], ref < 0);
      this.chains.set(ref, chain);
    }

    return chain;
  }

  /** A shape, put together from its chains the first time it's wanted. */
  private shape(i: number) {
    let shape = this.shapes.get(i);

    if (!shape) {
      const points: Point[] = [];
      let ref = 0;

      for (const delta of this.encoded[i]) {
        ref += delta;
        const chain = this.chain(ref);
        points.push(...(points.length ? chain.slice(1) : chain));
      }

      shape = new IndexedShape(pullInAtStops(points));
      this.shapes.set(i, shape);
    }

    return shape;
  }

  /** What a route's called on the front of the bus. */
  nameOf(route: string) {
    return this.routes[route]?.name ?? route;
  }

  /**
   * Where a bus on a route says it's going: what most trips show that take
   * the `shape`th of `shapesFor` that way, or without one, most that go
   * that way at all. Empty when the timetable doesn't say.
   */
  destinationOf(route: string, direction: number, shape?: number) {
    const found = this.routes[route];
    const way = direction ? 1 : 0;

    const sign =
      (shape === undefined ? undefined : found?.headsigns?.[way]?.[shape]) ??
      -1;

    return this.headsigns[sign >= 0 ? sign : (found?.usual?.[way] ?? -1)] ?? "";
  }

  /** The ways a route's trips go in a direction, or none if it's unknown. */
  shapesFor(route: string, direction: number): IndexedShape[] {
    const shapes = this.routes[route]?.directions[direction ? 1 : 0] ?? [];

    return shapes.map((i) => this.shape(i));
  }

  /**
   * Puts together one of the ways a route's trips go in a direction that
   * hasn't been yet, a millisecond or more's work each: true once they all
   * are, and `shapesFor` has only to hand them over.
   */
  prepare(route: string, direction: number) {
    const shapes = this.routes[route]?.directions[direction ? 1 : 0] ?? [];
    const next = shapes.find((i) => !this.shapes.has(i));

    if (next === undefined) return true;
    this.shape(next);

    return false;
  }
}

export async function loadBusRoutes(index: TileIndex) {
  const response = await fetch(`${BUSES_URL}/routes.json`);

  if (!response.ok) throw new Error(`bus routes: ${response.status}`);

  // SAFETY: routes.json is built by scripts/buses/build_routes.mjs as a
  // RoutesFile, and deployed with the app.
  return new BusRoutes((await response.json()) as RoutesFile, index);
}
