// Settles the buses' routes on the roads as the scene draws them: writes the
// `heights` in public/buses/routes.json. The council's survey, the mapped
// streets and the highways' decks don't lie on the bare earth, and a bus
// that's drawn off the road by a hand's width shows.
//
//   npx jiti scripts/buses/settle.ts [--check]
//
// Half a minute, and nothing's fetched, so run it whenever a road's height
// changes: after build_routes.mjs, or anything that rebuilds
// public/roads/streets/prepared or its highways, the terrain or the tunnels.
// With --check it writes nothing, and fails if it would have.
//
// Each route's taken along the very way its buses are drawn (in the left lane,
// over at the kerb for its stops, in the kerb lane of a highway), and each
// chain's two ways apart: a road that slopes across is a different height on
// either side.
import { readFileSync, writeFileSync } from "node:fs";
import {
  chainLines,
  type RoutesFile,
} from "../../src/components/scene/buses/routes";
import { KEEP_LEFT, keepToKerb } from "../../src/components/scene/buses/run";
import { keepLeft, stopping } from "../../src/components/scene/buses/side";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { Roads } from "../../src/components/scene/traffic/roads";
import type { Point } from "../../src/components/scene/trains/network";
import { createGroundSampler } from "../lib/geo.mjs";
import {
  easeGround,
  followLevel,
  type Level,
  type Place,
  thin,
} from "./heights";
import { levelsAt } from "./levels";
import { IN_LANE, readTunnels, tunnelAt } from "./tunnels.mjs";

const OUT = "public/buses/routes.json";
const HIGHWAYS = "public/roads/roads.json";

/** Heights are read this far apart along a route, m. */
const STEP = 2;

/** And kept to within this of what they were, m: less than shows. */
const CLOSE = 0.05;

/** The ground's somewhere else a bus could be if a road's this far off it, m. */
const CLEAR = 1.5;

/** The road through a tunnel's drawn within this of its floor, m. */
const ON_FLOOR = 1;

/**
 * Where there's no road under a bus, one this far either side, m, is what it's
 * on: Metlink's lines cut corners, and a lane can be narrower than they think.
 */
const BESIDE = [1, 2, 3, 4.5];

/** Rounds of smoothing: a seam between two surfaces isn't a kerb. */
const SMOOTHING = 2;

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const file: RoutesFile = json(OUT);
const index = new TileIndex(json("public/terrain/manifest.json"));
const highways = new Roads(json(HIGHWAYS), index);
const { groundHeight } = await createGroundSampler("public/terrain");
const [east, north] = index.manifest.origin;
const tunnels = await readTunnels();
const lines = chainLines(file, index);

// --- Every stretch of road a bus drives, each way, once: a chain from one of
// its points to the next, as the first shape down it takes it. ---

/** Where a bus is every STEP or so along a stretch, and how high. */
interface Stretch {
  at: Point[];
  /** The shape it was first driven by. */
  by: number;
}

/** By chain (negative coming back) and how many points along it that way. */
const stretches = new Map<string, Stretch>();

/**
 * A shape's way as a bus drives it, in points no more than STEP apart, and
 * which of them each stretch it takes runs between.
 */
function drive(steps: number[]) {
  const points: Point[] = [];
  const named = new Map<Point, string>();
  let ref = 0;

  for (const step of steps) {
    ref += step;
    const line = lines[Math.abs(ref) - 1];
    const count = line.length / 2;

    for (let k = points.length ? 1 : 0; k < count; k++) {
      const i = 2 * (ref > 0 ? k : count - 1 - k);
      const point: Point = [line[i], 0, line[i + 1]];
      named.set(point, ref + "," + k);
      points.push(point);
    }
  }

  const { way, s, offset } = stopping(points);
  const close: Point[] = [way[0]];
  const over = [KEEP_LEFT + offset(0)];

  const taken = way.slice(1).map((point, i) => {
    const length = s[i + 1] - s[i];
    const count = Math.max(Math.ceil(length / STEP), 1);
    const from = close.length - 1;
    const [[ax, , az], [bx, , bz]] = [way[i], point];

    for (let j = 1; j <= count; j++) {
      const t = j / count;
      close.push([ax + (bx - ax) * t, 0, az + (bz - az) * t]);
      over.push(KEEP_LEFT + offset(s[i] + length * t));
    }

    return { name: named.get(point)!, from, to: close.length - 1 };
  });

  return { points: keepLeft(close, over), taken };
}

/** Each shape as the stretches it takes. */
const shapes = file.shapes.map((steps, by) => {
  const { points, taken } = drive(steps);

  return taken.map(({ name, from, to }) => {
    let stretch = stretches.get(name);

    if (!stretch) {
      const at = points
        .slice(from, to + 1)
        .map(([x, y, z]): Point => [x, y, z]);

      stretches.set(name, (stretch = { at, by }));
    }

    return stretch;
  });
});

const all = [...stretches.values()];

const apart = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[2] - a[2]);

/** The way a road runs at point `i` of `points`: a unit x and z. */
function facing(points: Point[], i: number): [number, number] {
  const [ax, , az] = points[Math.max(i - 1, 0)];
  const [bx, , bz] = points[Math.min(i + 1, points.length - 1)];
  const length = Math.hypot(bx - ax, bz - az) || 1;

  return [(bx - ax) / length, (bz - az) / length];
}

// --- What's drawn at each point: the roads over it, or beside it where there
// are none, or a tunnel's floor, or the ground. ---

async function standings(looked: Stretch[]) {
  const points = looked.flatMap(({ at }) => at);
  const ways = looked.flatMap(({ at }) => at.map((_, i) => facing(at, i)));
  const levels = await levelsAt(points.map(([x, , z]) => [x, z]));

  for (const off of BESIDE) {
    const bare = levels.flatMap((held, i) => (held.length ? [] : [i]));

    const beside = await levelsAt(
      bare.flatMap((i) => {
        const [x, , z] = points[i];
        const [dx, dz] = ways[i];

        // To the right first: the middle of the road's that way.
        return [off, -off].map((o): [number, number] => [
          x - dz * o,
          z + dx * o,
        ]);
      })
    );

    bare.forEach((i, k) => {
      levels[i] = beside[2 * k].length ? beside[2 * k] : beside[2 * k + 1];
    });
  }

  const found = new Map<Point, Level[]>();

  for (const [i, point] of points.entries()) {
    const [x, , z] = point;
    const [e, n] = [east + x, north - z];
    const [dx, dz] = ways[i];
    const tunnel = tunnelAt(tunnels, [e, n], [[dx, -dz]], IN_LANE);
    const earth = (await groundHeight(e, n)) ?? 0;
    const ground = Math.max(earth * VERTICAL_SCALE, 0);
    const held = levels[i];

    // Or on a street over the hill, that runs the same way a while.
    if (tunnel && tunnel.floor !== null) {
      const floor = tunnel.floor * VERTICAL_SCALE + tunnel.top;

      if (held.every((y) => Math.abs(y - floor) > ON_FLOOR)) held.push(floor);
    }

    const stands = held.map((y): Level => ({ y, on: "road" }));

    if (held.every((y) => Math.abs(y - ground) > CLEAR))
      stands.push({ y: ground, on: "ground" });
    found.set(point, stands);
  }

  return found;
}

/** The points that are on nothing but the ground. */
const bare = new Set<Point>();

const set = (point: Point, { y, on }: Level) => {
  point[1] = y;

  if (on === "ground") bare.add(point);
};

/** Runs `settle` over the points of each shape that no shape before it had. */
function eachShape(
  settle: (points: Point[], gaps: number[], ours: boolean[]) => void
) {
  for (const [i, taken] of shapes.entries()) {
    if (taken.every(({ by }) => by !== i)) continue;
    const points = taken.flatMap(({ at }) => at);

    settle(
      points,
      points.map((point, k) => (k ? apart(points[k - 1], point) : 0)),
      taken.flatMap(({ at, by }) => at.map(() => by === i))
    );
  }
}

const standing = await standings(all);

eachShape((points, gaps, ours) => {
  const places = points.map((point, i): Place => {
    // Where another shape's been, it's settled which.
    const levels: Level[] = ours[i]
      ? standing.get(point)!
      : [{ y: point[1], on: "road" }];

    return { gap: gaps[i], levels };
  });

  followLevel(places).forEach((level, i) => {
    if (ours[i]) set(points[i], level);
  });
});

// On a highway they're over in the kerb lane, which can only be told once it's
// known they're on it and not under it.
{
  const moved = new Map<Stretch, Point[]>();

  for (const [i, taken] of shapes.entries()) {
    if (taken.every(({ by }) => by !== i)) continue;
    const points = taken.flatMap(({ at }) => at);
    const s = [0];

    for (let k = 1; k < points.length; k++)
      s.push(s[k - 1] + apart(points[k - 1], points[k]));

    const over = keepToKerb({ points, s }, highways).points;
    let from = 0;

    for (const stretch of taken) {
      const at = over.slice(from, (from += stretch.at.length));

      if (stretch.by === i && at.some((p, k) => apart(p, stretch.at[k]) > 0.01))
        moved.set(stretch, at);
    }
  }

  for (const [stretch, at] of moved) stretch.at = at;

  for (const [point, stands] of await standings([...moved.keys()])) {
    const [, was] = point;

    const near = stands.reduce((a, b) =>
      Math.abs(b.y - was) < Math.abs(a.y - was) ? b : a
    );

    // It was over a gap, and there's nothing there either.
    if (Math.abs(near.y - was) < CLEAR) set(point, near);
  }
}

// The ground where there's no road, eased into the roads either side.
const eased = new Set<Point>();

eachShape((points, gaps, ours) => {
  const fixed = points.map((point, i) => !ours[i] || !bare.has(point));

  let heights = easeGround(
    points.map(([, y]) => y),
    gaps,
    fixed
  );

  for (let round = 0; round < SMOOTHING; round++)
    heights = heights.map((y, i) =>
      !ours[i] || i === 0 || i === heights.length - 1
        ? y
        : (heights[i - 1] + 2 * y + heights[i + 1]) / 4
    );

  points.forEach((point, i) => {
    if (!ours[i] || eased.has(point)) return;
    eased.add(point);
    point[1] = heights[i];
  });
});

// --- Each chain's heights both ways, and as few of them as will do. ---

/** A stretch's height, `t` of the way along it. */
const heightOn = ({ at }: Stretch, t: number) => {
  const d = t * (at.length - 1);
  const i = Math.min(Math.floor(d), Math.max(at.length - 2, 0));
  const [a, b] = [at[i], at[Math.min(i + 1, at.length - 1)]];

  return a[1] + (b[1] - a[1]) * (d - i);
};

let given = 0;

const heights = await Promise.all(
  lines.map(async (line, c) => {
    const count = line.length / 2;
    const s: number[] = [];
    const there: (number | undefined)[] = [];
    const back: (number | undefined)[] = [];
    const corners: number[] = [];
    let along = 0;

    for (let k = 1; k < count; k++) {
      const [ax, az, bx, bz] = line.slice(2 * k - 2, 2 * k + 2);
      const length = Math.hypot(bx - ax, bz - az);
      const out = stretches.get(c + 1 + "," + k);
      const home = stretches.get(-(c + 1) + "," + (count - k));
      const steps = Math.max(Math.ceil(length / STEP), 1);

      // Where two stretches meet, the first has the say.
      for (let j = k > 1 ? 1 : 0; j <= steps; j++) {
        const t = j / steps;
        s.push(along + length * t);
        there.push(out && heightOn(out, t));
        back.push(home && heightOn(home, 1 - t));

        if (j === steps || !j) corners.push(s.length - 1);
      }

      along += length;
    }

    // Out to a stop's pole, where no bus goes: it's only to know it by.
    const [x, z] = line;
    const earth = (await groundHeight(east + x, north - z)) ?? 0;
    const ground = Math.max(earth * VERTICAL_SCALE, 0);

    /** What's missing one way, from the other or else what's before it. */
    const whole = (
      mine: (number | undefined)[],
      other: (number | undefined)[]
    ) => {
      let last = [...mine, ...other].find((y) => y !== undefined) ?? ground;

      return mine.map((y, i) => (last = y ?? other[i] ?? last));
    };

    const ways = [whole(there, back), whole(back, there)];
    const kept = thin(s, ways, CLOSE, corners);
    given += kept.length;
    let last = [0, 0, 0];

    return kept.flatMap((i) => {
      const [a, b] = ways.map((h) => Math.round((h[i] / VERTICAL_SCALE) * 100));
      const next = [Math.round(s[i] * 10), a, b - a];
      const step = next.map((v, k) => v - last[k]);
      last = next;

      return step;
    });
  })
);

const { chains, heights: _, ...rest } = file;
const was = readFileSync(OUT, "utf8");
const now = JSON.stringify({ chains, heights, ...rest });

console.log(
  `${all.length} stretches, ${eased.size} points, ` +
    `${bare.size} of them off the roads; ` +
    `${given} heights, ${(now.length / 1024).toFixed(0)} KB`
);

if (process.argv.includes("--check")) {
  if (now !== was)
    throw Error("The roads have changed: run npx jiti scripts/buses/settle.ts");
} else writeFileSync(OUT, now);
