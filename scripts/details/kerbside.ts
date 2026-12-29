// Keeps fences off the roads. A fence mapped from a photo and a road drawn to
// its usual width don't always agree where the edge is, and a fence that's
// said to cross a road has a gap or a gate there.
//
//   npx jiti scripts/details/kerbside.ts <in.json> <out.json>
//
// For build_fences.mjs, which writes its lines to the one and reads which of
// them have changed, and to what, from the other.
import { readFileSync, writeFileSync } from "node:fs";
import { createGroundSampler } from "../lib/geo.mjs";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { CELL, NONE, Plan, SQUARE, nearest, roads } from "../placement/drawn";
import { inParts } from "../placement/parts";
import { offRoad, type Point } from "./offRoad";

/** A line's kind, and its points: x, z and the ground, in the scene's metres. */
type Line = [kind: number, points: Point[]];

/** The lines there are now where a line was, by its place in the list. */
type Changed = [line: number, now: Point[][]][];

/** A line's points reach this far out of the square its first is in, m. */
const MARGIN = 280;

/** A road this near a fence's foot, up or down, is one it'd stand on, m. */
const LEVEL = 2;

/** build_fences.mjs's kinds: walls and guard rails can stand on a verge. */
const WALL = 4;
const GUARD = 7;

/** From here on they're decks, pools and the like: four corners, not a line. */
const DECK = 9;

/** More of a deck than this on a road, and it's a mistake. */
const SHARE = 0.05;

const [, , IN, OUT] = process.argv;

const lines: Line[] = JSON.parse(readFileSync(IN, "utf8"));
const bySquare = new Map<string, number[]>();

for (const [i, [, [[x, z]]]] of lines.entries()) {
  const key = Math.floor(x / SQUARE) + "," + Math.floor(z / SQUARE);
  const own = bySquare.get(key);

  if (own) own.push(i);
  else bySquare.set(key, [i]);
}

async function look(squares: string[]): Promise<Changed> {
  const { groundHeight, manifest } =
    await createGroundSampler("public/terrain");

  const [east, north] = manifest.origin;
  const changed: Changed = [];

  const ground = async (x: number, z: number) =>
    (await groundHeight(east + x, north - z)) ?? 0;

  for (const square of squares) {
    const [sx, sz] = square.split(",").map(Number);
    const plan = new Plan(sx, sz, MARGIN);
    const seal = await roads(plan);

    if (!seal.high.some((y) => y !== NONE)) continue;

    for (const i of bySquare.get(square)!) {
      const [kind, points] = lines[i];
      const onVerge = kind === WALL || kind === GUARD;

      const blocked = (x: number, z: number, foot: number) => {
        const cell = plan.cell(x, z);

        if (cell < 0 || (onVerge && seal.verge[cell])) return false;
        const road = nearest(seal, cell, foot * VERTICAL_SCALE);

        return road !== NONE && Math.abs(road - foot * VERTICAL_SCALE) < LEVEL;
      };

      if (kind >= DECK) {
        if (covered(points, blocked) > SHARE) changed.push([i, []]);
        continue;
      }

      const now = offRoad(points, blocked);

      if (!now) continue;

      for (const line of now)
        for (const point of line) point[2] = await ground(point[0], point[1]);
      changed.push([i, now]);
    }
  }

  return changed;
}

/** How much of what's inside four corners is `blocked`, 0 to 1. */
function covered(
  [a, b, c, d]: Point[],
  blocked: (x: number, z: number, foot: number) => boolean
) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / CELL));
  const m = Math.max(2, Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / CELL));
  let on = 0;

  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const [u, v] = [(i + 0.5) / n, (j + 0.5) / m];

      const mix = (k: 0 | 1 | 2) =>
        (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v;

      if (blocked(mix(0), mix(1), mix(2))) on++;
    }

  return on / (n * m);
}

void inParts(
  "scripts/details/kerbside.ts",
  () => [...bySquare.keys()].sort(),
  look,
  (parts) => writeFileSync(OUT, JSON.stringify(parts.flat()))
);
