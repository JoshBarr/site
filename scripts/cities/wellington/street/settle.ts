// Stands the central city's stairs, street furniture and car park bays
// (collect.py) on what the scene draws: the footpaths, the ground, and clear of
// the buildings and roads, which aren't quite where OpenStreetMap has them.
//
//   npx jiti scripts/cities/wellington/street/settle.ts
//
// Run after anything that changes the streets, the buildings or the squares'
// outlines. Writes settled.json for the models step (./index.ts), and the
// street trees the survey hasn't got to scripts/trees/street.json: pack.ts
// after it puts them in.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WATERFRONT_ORIGIN } from "../../../../src/components/scene/port/wharfPlan";
import {
  nztmToWorld,
  TileIndex,
} from "../../../../src/components/scene/terrain/manifest";
import {
  CELL,
  footpaths,
  type Kerb,
  models,
  NONE,
  Plan,
  roads,
  roofs,
  SQUARE,
  tilesOver,
} from "../../../placement/drawn";
import { groundUnder } from "../drape";
import { MODELLED } from "../waterfront/modelled";
import { decks } from "./decks";
import { climb } from "./flight";
import type { FurnitureKind } from "./furniture";
import { missingTrees } from "./trees";
import type { Seen, SettledFlight, SettledThing, Spot } from "./types";

interface Mapped {
  things: {
    kind: FurnitureKind;
    at: Spot;
    facing?: number;
    size?: number;
    plain?: boolean;
  }[];
  flights: {
    id: number;
    path: Spot[];
    wide: number;
    steps: number;
    rails: boolean | null;
  }[];
  bays: [number, number, number, number][];
  trees: [
    e: number,
    n: number,
    height: number,
    wide: number,
    needles: number,
  ][];
}

const HERE = join("scripts", "cities", "wellington", "street");

const mapped: Mapped = JSON.parse(
  readFileSync(join(HERE, "mapped.json"), "utf8")
);

const index = new TileIndex(
  JSON.parse(readFileSync("public/terrain/manifest.json", "utf8"))
);

const [x0, z0] = nztmToWorld(index.manifest, ...WATERFRONT_ORIGIN);

/** Anything standing this far over the ground is in the way, m. */
const BLOCKED = 0.4;

/** And a road or path this far off it is another one, over or under it. */
const LEVEL = 1.5;

/**
 * Where the ground's lower than this it's the sea bed or the shore, m, and what
 * there is to stand on is a wharf or a deck over it: no higher than `ALOFT`.
 */
const ASHORE = 1;
const ALOFT = 5;

/**
 * The ground falls away to the sea from about here, m, and more of a slope than
 * `STEEP` under half of something is no place for it.
 */
const BANK = 2;
const STEEP = 0.15;

/** A deck is level: its corners are within this of each other, m. */
const EVEN = 0.25;

/**
 * Which way something faces in the aerial photo, where a gap in the deck as
 * it's drawn would turn it: as mapped, and the bearing.
 */
const SEEN: [east: number, north: number, facing: number][] = [
  [334.4, -476.7, 80],
];

/** A deck's at least this far over the ground, m. Paving lies on it. */
const RAISED = 0.3;

/** A seat on a wharf faces the water if there's any this near, m. */
const VIEW = 12;

/** And this near to it, it's along the edge, m. */
const EDGE = 2.5;

/** How far something's moved to be clear of a wall or a road, m. */
const NUDGE = 2.5;

// Everything's in the squares round the harbour's corner.
const box = { west: -960, east: 872, north: -1220, south: 1156 };
const ground = await groundUnder(index, [x0, 0, z0], box);

interface Square {
  plan: Plan;
  top: Float32Array;
  walk: Float32Array;
  high: Float32Array;
  low: Float32Array;
  kerbs: Kerb[];
  /** The wharves, and what's modelled by hand, which may be a deck. */
  deck: Float32Array;
  stood: Float32Array;
  /** `top`, and what's fixed to the wharves. */
  fixed: Float32Array;
}

const squares = new Map<string, Promise<Square>>();

const key = (x: number, z: number) =>
  [Math.floor(x / SQUARE), Math.floor(z / SQUARE)] as const;

async function load(x: number, z: number): Promise<Square> {
  const plan = new Plan(x, z, 16);
  const top = roofs(plan, await tilesOver(plan));
  const stood = new Float32Array(top.length).fill(NONE);
  models(plan, stood);

  for (const [cell, y] of stood.entries()) top[cell] = Math.max(top[cell], y);
  const fixed = top.slice();
  const deck = decks(plan, fixed);
  const { high, low } = await roads(plan);
  const { top: walk, kerbs } = footpaths(plan);

  return { plan, top, walk, high, low, kerbs, deck, stood, fixed };
}

const places = [
  ...mapped.things.map(({ at }) => at),
  ...mapped.flights.flatMap(({ path }) => path),
  ...mapped.bays.map(([e, n]): Spot => [e, n]),
  ...mapped.trees.map(([e, n]): Spot => [e, n]),
];

for (const [e, n] of places) {
  const at = key(x0 + e, z0 - n);

  if (!squares.has(at.join())) squares.set(at.join(), load(...at));
}

const loaded = new Map<string, Square>();

for (const [at, square] of squares) loaded.set(at, await square);

/** How high a hand-made deck is at a place, whatever's along its edge. */
function level({ plan, stood }: Square, x: number, z: number) {
  const round = [-1, 0, 1]
    .flatMap((i) =>
      [-1, 0, 1].map((j) => stood[plan.cell(x + i * CELL, z + j * CELL)])
    )
    .toSorted((a, b) => a - b);

  // Most of it's the deck, if it is one.
  const middle = round[4];
  const even = round.filter((y) => Math.abs(y - middle) < EVEN);

  return even.length > 5 ? middle : NONE;
}

/** What's drawn at a place: the ground's height, and what's in the way. */
function look([e, n]: Spot): Seen {
  const [x, z] = [x0 + e, z0 - n];
  const square = loaded.get(key(x, z).join());
  const bare = ground(e, -n);

  if (!square) return { y: bare, blocked: false, road: false };
  const cell = square.plan.cell(x, z);
  const near = (y: number) => y !== NONE && Math.abs(y - bare) < LEVEL;
  const seal = [square.high[cell], square.low[cell]].find(near);
  const walk = square.walk[cell];
  const y = Math.max(bare, near(walk) ? walk : bare, seal ?? bare);

  return {
    y,
    blocked: square.top[cell] > y + BLOCKED,
    road: seal !== undefined && !near(walk),
  };
}

/** The same with the wharves, and the waterfront's paving, to stand on. */
function stand([e, n]: Spot): Seen {
  const seen = look([e, n]);
  const [x, z] = [x0 + e, z0 - n];
  const square = loaded.get(key(x, z).join());

  if (!square) return seen;
  const cell = square.plan.cell(x, z);
  const decks = [square.deck[cell]];

  // A road or a model over water has nothing under it to be near.
  if (ground(e, -n) < ASHORE)
    decks.push(square.low[cell], square.walk[cell], level(square, x, z));

  const y = Math.max(seen.y, ...decks.filter((own) => own < ALOFT));

  return { ...seen, y, blocked: square.fixed[cell] > y + BLOCKED };
}

function within([e, n]: Spot, ring: readonly Spot[]) {
  let inside = false;

  for (const [i, [a, b]] of ring.entries()) {
    const [c, d] = ring[(i + 1) % ring.length];

    if (b > n !== d > n && e < ((c - a) * (n - b)) / (d - b) + a)
      inside = !inside;
  }

  return inside;
}

const rings = MODELLED.map((ring) =>
  ring.map(([e, n]): Spot => [
    e - WATERFRONT_ORIGIN[0],
    n - WATERFRONT_ORIGIN[1],
  ])
);

/** Somewhere modelled whole, with its own steps and seats. */
const modelled = (spot: Spot) => rings.some((ring) => within(spot, ring));

/** The nearest place to one that's clear of the buildings, and the road. */
function clear([e, n]: Spot, ok: (spot: Spot) => boolean): Spot | null {
  for (let r = 0; r <= NUDGE; r += 0.25)
    for (let k = 0; k < (r ? 16 : 1); k++) {
      const turn = (k * Math.PI) / 8;
      const spot: Spot = [e + Math.cos(turn) * r, n + Math.sin(turn) * r];

      if (ok(spot)) return spot;
    }

  return null;
}

/** The way to the nearest water, as a bearing in radians, and how far it is. */
function seaward([e, n]: Spot) {
  let found: number | null = null;

  for (let r = 0.5; r <= VIEW; r += 0.5) {
    let [east, north] = [0, 0];

    for (let k = 0; k < 32; k++) {
      const turn = (k * Math.PI) / 16;
      const [de, dn] = [Math.sin(turn), Math.cos(turn)];

      if (stand([e + de * r, n + dn * r]).y > 0) continue;
      east += de;
      north += dn;
    }

    if (!east && !north) continue;

    // Some way past the edge, it's square to the middle of what's seen of it.
    if (found !== null && r >= found + 1.5)
      return { off: found, out: Math.atan2(east, north) };

    found ??= r;
  }

  return null;
}

/** The way out from the road at the nearest kerb, as a bearing, and how far. */
function kerbside([e, n]: Spot) {
  const [x, z] = [x0 + e, z0 - n];
  let best = { off: Infinity, out: 0 };

  for (const kerb of loaded.get(key(x, z).join())?.kerbs ?? []) {
    const off = Math.hypot(kerb.x - x, kerb.z - z);

    if (off < best.off)
      best = { off, out: Math.atan2(kerb.out[0], -kerb.out[1]) };
  }

  return best;
}

const degrees = (v: number) =>
  Math.round(((v * 180) / Math.PI + 720) % 360) % 360;

const round = (v: number) => Math.round(v * 100) / 100;

const things: SettledThing[] = [];
const lost: Record<string, number> = {};

for (const { kind, at, facing, size, plain } of mapped.things) {
  if (modelled(at)) continue;

  const low = ground(at[0], -at[1]);
  const thin = kind === "bollard" || (kind === "flagpole" && low < ASHORE);

  /** Whether it fits there, and if it has to be `even`, on the level. */
  const room = (spot: Spot, even = false) => {
    const middle = stand(spot).y;

    return [0, 1, 2, 3].every((k) => {
      const turn = (k * Math.PI) / 2;
      const r = thin ? 0.1 : 0.45;

      const { y, blocked } = stand([
        spot[0] + Math.cos(turn) * r,
        spot[1] + Math.sin(turn) * r,
      ]);

      // All of it's on the deck, where that's over water.
      return !blocked && y >= ASHORE && (!even || Math.abs(y - middle) < STEEP);
    });
  };

  // Bollards and bike racks are on the road in places. Nothing else is.
  const spot =
    (low < BANK
      ? clear(at, (own) => room(own, true) && !look(own).road)
      : null) ??
    clear(at, (own) => room(own) && !look(own).road) ??
    (kind === "racks" || kind === "bollard"
      ? clear(at, (own) => room(own))
      : null);

  if (!spot) {
    lost[kind] = (lost[kind] ?? 0) + 1;
    continue;
  }

  const { y } = stand(spot);
  const { off, out } = kerbside(spot);
  const over = low < ASHORE || y > look(spot).y + RAISED;
  const sea = over ? seaward(spot) : null;

  // Beside the road a seat has its back to it, and further in it faces it.
  const seen = SEEN.find(([e, n]) => Math.hypot(e - at[0], n - at[1]) < 0.5);

  const turn =
    seen?.[2] ??
    facing ??
    degrees(sea?.out ?? (off < 2.2 ? out : out + Math.PI));

  // Those along a wharf's edge have no backs, in the aerial photo.
  const slab = plain || (kind === "bench" && sea && sea.off < EDGE);
  things.push([
    kind,
    round(spot[0]),
    round(spot[1]),
    round(y),
    turn,
    slab ? 0 : (size ?? 1),
  ]);
}

const flights: SettledFlight[] = [];
const refused: Record<string, number> = {};

for (const flight of mapped.flights) {
  const middle = flight.path[Math.floor(flight.path.length / 2)];

  if (modelled(middle) || modelled(flight.path[0])) continue;
  const climbed = climb(flight, look);

  if ("why" in climbed) refused[climbed.why] = (refused[climbed.why] ?? 0) + 1;
  else flights.push(climbed);
}

const bays = mapped.bays.flatMap(([a, b, c, d]) => {
  const ends = [0, 1, 2, 3].map((k): Spot => [
    a + ((c - a) * k) / 3,
    b + ((d - b) * k) / 3,
  ]);

  const seen = ends.map(look);

  if (modelled(ends[1]) || seen.some(({ blocked, road }) => blocked || road))
    return [];

  return [[a, b, c, d, ...seen.map(({ y }) => round(y))]];
});

const trees = missingTrees(mapped.trees, WATERFRONT_ORIGIN, look, modelled);

const SETTLED = join(HERE, "settled.json");

const TREES = join("scripts", "trees", "street.json");

writeFileSync(SETTLED, JSON.stringify({ things, flights, bays }));

writeFileSync(TREES, JSON.stringify(trees));

execFileSync(join("node_modules", ".bin", "oxfmt"), [SETTLED, TREES]);

console.log(
  trees.length,
  "street trees,",
  things.length,
  "things,",
  flights.length,
  "flights of stairs,",
  bays.length,
  "bay lines; no room for",
  lost,
  "stairs left out:",
  refused
);
