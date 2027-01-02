// Builds public/details/fences: the fences, walls, hedges, retaining
// walls and guard rails OpenStreetMap has round Wellington (© OpenStreetMap
// contributors, ODbL), and the fences between homes that LINZ's 2025 aerial
// photos show (CC BY 4.0, scripts/gardens/fences.py), each a line of points on
// the ground with a kind and a height, cut into 256 m chunks for the scene to
// build and draw near the camera (src/components/scene/fences). With them go
// the decks, pools and trampolines the photos show in the yards
// (scripts/gardens/yards.py), each the four corners of a square on the ground.
//
//   node scripts/details/build_fences.mjs [--refresh] [--fetch]
//
// --fetch only gets OpenStreetMap's, which the street bake needs. That finds
// where the ways in go through the photos' fences (.cache/gardens/yards.bin),
// so run this again after it.
//
// Ground heights are off the ground as it's drawn close up, levelled for courts
// and cut for streets (so run ../traffic/bake_terrain.mjs first). By a road,
// where it's cut to below the seal, a fence stands level with that instead
// (kerbside.ts). The Overpass answer is cached in .cache/details/osm_barriers.json; --refresh fetches it again.
//
// What's guessed: OpenStreetMap rarely says how tall a fence is or what it's
// made of. A fence with no `fence_type` is a timber boundary fence where
// there are houses near it, and post-and-wire on farmland; heights are
// typical ones (HEIGHTS) unless tagged. Beside a public building the scene
// has a model of (scripts/cities/wellington/civic) it's a low railing, and
// what the photos show there as a fence is left out: it's mostly steps, ramps
// and hedges. So it is inside the campuses that have such models
// (campuses.json, OpenStreetMap's outlines), where it's paths and shadows more
// than fences, and inside the suburbs' parks and schools, whose plans have
// their own. None are drawn along the waterfront where its walls and rails
// are modelled by hand (scripts/cities/wellington/waterfront/modelled.ts).
// A retaining wall's height is the step the lidar's ground makes
// across it. Those the photos show in the suburbs' parks that aren't mapped are
// in the parks' plans (scripts/cities/wellington/suburbs). Segments inside a building's footprint (OSM), or over the sea,
// are left out. One along the edge of a road the scene draws is moved off it,
// and one across a road is cut there (kerbside.ts), so the streets and the
// models have to be baked first.
//
// Output: fences.json, {chunk, tile: sizes m, tiles: [[tx, tz, hash], ...]}
// (tiles in world x east and z south from the terrain's origin, over the
// tile size), and fences/{tx}_{tz}.bin, one a tile, little-endian:
//   u32 magic "FNC1", f32 chunk size m, u32 chunks, lines, points, f32 PAD
//   chunks, 12 bytes each: i16 cx, cz (world x east and z south from the
//     terrain's origin, over the chunk size), u32 first line, u32 lines
//   lines, 8 bytes each: u32 first point, u16 points, u8 kind,
//     u8 height (decimetres above the ground)
//   points, 6 bytes each: u16 x, z across their chunk and PAD m round it
//     (0..65535 over size + 2 PAD), u16 ground (terrain encoding:
//     (h + offset) * scale)
//   padded to 4 bytes.

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { promisify } from "node:util";
import { createJiti } from "jiti";
import { createGroundSampler, toNztm } from "../lib/geo.mjs";

const load = createJiti(import.meta.url);
const { CIVIC } = load("../cities/wellington/civic/index.ts");
const { MODELLED } = load("../cities/wellington/waterfront/modelled.ts");

const { sampleHeight } = load(
  "../../src/components/scene/terrain/sampleHeight.ts"
);

const { plannedFences, plannedGrounds, unfenced } = load(
  "../cities/wellington/suburbs/plans.ts"
);

const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);

const TERRAIN = path.join(ROOT, ".cache/terrain/surface/terrain-baked");
const CAMPUSES = path.join(ROOT, "scripts/details/campuses.json");
const OUT_DIR = path.join(ROOT, "public/details");
const TILE_DIR = path.join(OUT_DIR, "fences");
const CACHE_DIR = path.join(ROOT, ".cache/details");
const OSM = path.join(CACHE_DIR, "osm_barriers.json");
const YARDS = path.join(ROOT, ".cache/gardens/yards.bin");
const BUILT = path.join(ROOT, ".cache/gardens/yards-built.bin");
const BUILDINGS = path.join(ROOT, ".cache/terrain/osm_buildings.json");

/** The terrain's level-5 region and a little over: south, west, north, east. */
const BOUNDS = [-41.44, 174.57, -41.04, 175.18];

const QUERY = `[out:json][timeout:240];
(
  way["barrier"~"^(fence|wall|hedge|retaining_wall|guard_rail|city_wall|handrail|jersey_barrier|cable_barrier)$"](${BOUNDS});
);
out body geom;`;

const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

/** Kinds, as the scene draws them (fences/kinds.ts has the same numbers). */
const KIND = {
  paling: 0,
  wire: 1,
  chain: 2,
  railing: 3,
  wall: 4,
  retaining: 5,
  hedge: 6,
  guard: 7,
  yard: 8,
  deck: 9,
  pool: 10,
  tub: 11,
  trampoline: 12,
};

/** Heights, m, when OSM doesn't say. */
const HEIGHTS = {
  paling: 1.8,
  picket: 1.0,
  wire: 1.1,
  chain: 1.8,
  predator: 2.2,
  railing: 1.1,
  wall: 1.2,
  cityWall: 3,
  jersey: 0.8,
  hedge: 1.6,
  guard: 0.75,
};

/** Tallest believed from a tag, m: past it a tag's a typo, or a building. */
const MAX_HEIGHT = 6;

/** A retaining wall's height is its step, within these, m. */
const RETAINING_MIN = 0.6;
const RETAINING_MAX = 4;

/** Ground is read this far either side of a retaining wall, m. */
const RETAINING_PROBE = 3;

/**
 * A fence with no type is a boundary fence if a building's within this
 * many metres of it, else a farm's post-and-wire.
 */
const TOWN_REACH = 40;

/** One this near a modelled public building is that building's, m. */
const PUBLIC_REACH = 30;

/** The photos' fences this near one are dropped, unless a neighbour's, m. */
const GROUNDS_REACH = 15;

/** A neighbour's is nearer to the neighbour by this much, m. */
const NEARER = 0.5;

/** One this near a campus's edge may be the neighbours' fence, m. */
const CAMPUS_EDGE = 3;

/** Lines are cut into pieces no longer than this, m, to follow the ground. */
const STEP = 4;

/** A yard's fence drops points the ground's this near straight without, m:
 * its foot's sunk deeper than that. */
const FLAT = 0.16;

/** Chunks, m. */
const CHUNK = 256;

/**
 * Points are stored across their chunk and this far round it, m: a line's
 * piece is in the chunk its middle is, so its ends reach up to STEP past, and
 * a pool's or a deck's corners half its length.
 */
const PAD = 12;

/** A deck this far above the lowest ground under it isn't one, m. */
const DECK_DROP = 2.5;

/** Files are tiles this many chunks across. */
const TILE = 8;

/** Lower than this, m, the ground's the sea's (or a lake's) floor. */
const SEA = -0.2;

// --- Fetching ---

async function fetchOsm() {
  for (let attempt = 0; attempt < 6; attempt++) {
    for (const mirror of MIRRORS) {
      try {
        const response = await fetch(mirror, {
          method: "POST",
          headers: {
            "User-Agent": "joshbarr.com scene builder",
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({ data: QUERY }),
          signal: AbortSignal.timeout(300_000),
        });

        if (response.ok) return await response.json();
        console.log(`${mirror}: ${response.status}`);
      } catch (error) {
        console.log(`${mirror}: ${error.message}`);
      }
    }

    // Busy: back off, and try them all again.
    await new Promise((resolve) => setTimeout(resolve, 15_000 * 2 ** attempt));
  }

  throw new Error("overpass: every mirror failed");
}

async function loadOsm() {
  if (existsSync(OSM) && !process.argv.includes("--refresh")) {
    return JSON.parse(await readFile(OSM, "utf8"));
  }

  const osm = await fetchOsm();
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(OSM, JSON.stringify(osm));

  return osm;
}

// --- Tags ---

/** Metres from an OSM height ("1.8", "1.8 m", "180 cm", "6'"), or null. */
export function parseHeight(value) {
  if (!value) return null;
  const match = /^\s*([\d.]+)\s*(m|cm|'|ft)?\s*$/i.exec(value);

  if (!match) return null;
  let metres = Number(match[1]);
  const unit = match[2]?.toLowerCase();

  if (unit === "cm") metres /= 100;

  if (unit === "'" || unit === "ft") metres *= 0.3048;

  return metres > 0 && metres <= MAX_HEIGHT ? metres : null;
}

/**
 * A barrier's kind and height, m (null for a retaining wall's, which the
 * ground gives), from its tags; `town`, whether there are buildings near, and
 * `grand`, whether one of them is a public one.
 */
export function classify(tags, town, grand = false) {
  const barrier = tags.barrier;
  const type = (tags.fence_type ?? tags.material ?? "").toLowerCase();
  const tagged = parseHeight(tags.height);

  if (barrier === "retaining_wall")
    return { kind: "retaining", height: tagged };

  if (barrier === "hedge")
    return { kind: "hedge", height: tagged ?? HEIGHTS.hedge };

  if (barrier === "guard_rail" || barrier === "cable_barrier") {
    return { kind: "guard", height: tagged ?? HEIGHTS.guard };
  }

  if (barrier === "jersey_barrier") {
    return { kind: "wall", height: tagged ?? HEIGHTS.jersey };
  }

  if (barrier === "city_wall") {
    return { kind: "wall", height: tagged ?? HEIGHTS.cityWall };
  }

  if (barrier === "wall")
    return { kind: "wall", height: tagged ?? HEIGHTS.wall };

  if (barrier === "handrail") {
    return { kind: "railing", height: tagged ?? HEIGHTS.railing };
  }

  // A fence, by what it's made of.
  // Zealandia's predator fence: steel mesh with a hood, 2.2 m.
  if (/predator/.test(type)) {
    return { kind: "chain", height: tagged ?? HEIGHTS.predator };
  }

  if (/chain|mesh|welded|net/.test(type)) {
    return { kind: "chain", height: tagged ?? HEIGHTS.chain };
  }

  if (/wire|barbed|electric|pole|post|deer|split_rail|rail$|farm/.test(type)) {
    return { kind: "wire", height: tagged ?? HEIGHTS.wire };
  }

  if (/metal|railing|bars|pipe|steel|iron|aluminium|glass/.test(type)) {
    return { kind: "railing", height: tagged ?? HEIGHTS.railing };
  }

  if (/concrete|brick|stone|block|masonry|gabion|wall/.test(type)) {
    return { kind: "wall", height: tagged ?? HEIGHTS.wall };
  }

  if (/picket/.test(type)) {
    return { kind: "paling", height: tagged ?? HEIGHTS.picket };
  }

  if (/wood|timber|board|paling|panel|plank|lattice|bamboo/.test(type)) {
    return { kind: "paling", height: tagged ?? HEIGHTS.paling };
  }

  if (grand) return { kind: "railing", height: tagged ?? HEIGHTS.railing };

  return town
    ? { kind: "paling", height: tagged ?? HEIGHTS.paling }
    : { kind: "wire", height: tagged ?? HEIGHTS.wire };
}

// --- Buildings ---

/** The outlines of the public buildings there are models of. */
async function loadPublic() {
  const file = path.join(ROOT, "scripts/buildings/fronts/public.json");
  const modelled = new Set(CIVIC.map(({ osm }) => osm));

  return JSON.parse(await readFile(file, "utf8")).flatMap(({ osm, ring }) =>
    modelled.has(osm) ? [ring] : []
  );
}

/** How near any of a line's points is to an outline's sides, m. */
const gap = (line, ring) =>
  Math.min(
    ...line.flatMap(([e, n]) =>
      ring.map(([ae, an], i) => {
        const [be, bn] = ring.at(i - 1);
        const [de, dn] = [be - ae, bn - an];

        const along =
          ((e - ae) * de + (n - an) * dn) / (de * de + dn * dn || 1);

        const t = Math.min(Math.max(along, 0), 1);

        return Math.hypot(e - ae - t * de, n - an - t * dn);
      })
    )
  );

/** Whether any of a line's points is within `reach` of an outline's sides. */
const beside = (line, ring, reach) => gap(line, ring) < reach;

/**
 * Whether what the photos show as a fence at `point` is part of a public
 * building's own grounds: steps, a ramp or a hedge there, and no neighbour's
 * house nearer to it. `others` are the outlines round it.
 */
export function inGrounds(point, grounds, others) {
  const own = Math.min(...grounds.map((ring) => gap([point], ring)));

  return (
    own < GROUNDS_REACH &&
    !others.some((ring) => gap([point], ring) < own - NEARER)
  );
}

/**
 * Whether over a third of a line is inside one of `rings`. What the photos show
 * as a fence and runs on into a switchyard is a shadow, or the steel in there,
 * and not one outside it either.
 */
export const mostlyIn = (points, rings) =>
  rings.some(
    (ring) =>
      points.filter(([e, n]) => inside(ring, e, n)).length > points.length / 3
  );

/** Whether a point is inside one of `campuses`, and not by its boundary. */
export const onCampus = ([e, n], campuses) =>
  campuses.some(
    ({ ring }) => inside(ring, e, n) && gap([[e, n]], ring) > CAMPUS_EDGE
  );

/**
 * How a retaining wall stands, from the ground on each of its points and
 * either side, m: its height, and the ground the scene's to stand it on,
 * halfway down it (fences/geometry.ts). Its top is level with the bank it
 * holds. The ground on the line alone won't do: it's part way up a bank, and
 * so a line that's mapped a foot off goes up and down by a yard.
 */
export function retained(line, sides, mapped) {
  // The scene's hills are steeper than the real ones, and its walls aren't.
  // Without one sample's worth of bumps, but with a real step or a slope.
  const drawn = (v) =>
    v.map(
      (h, i) =>
        VERTICAL_SCALE *
        (i && i < v.length - 1 ? (v[i - 1] + 2 * h + v[i + 1]) / 4 : h)
    );

  const bank = drawn(sides.map(([a, b]) => Math.max(a, b)));
  const foot = drawn(sides.map(([a, b]) => Math.min(a, b)));
  const tallest = mapped ?? RETAINING_MAX;

  // More than it could hold is part bank. It stands in the middle of that, or
  // on the ground there, if it's drawn at the top or the bottom.
  const tops = bank.map((h, i) => {
    const over = Math.max(0, h - foot[i] - tallest);
    const on = line[i] * VERTICAL_SCALE;

    return Math.max(on, Math.min(on + tallest, h - over / 2));
  });

  const step = Math.max(...tops.map((top, i) => top - foot[i]));

  const height =
    mapped ?? Math.min(RETAINING_MAX, Math.max(RETAINING_MIN, step));

  return {
    height,
    ground: tops.map((top) => (top - height / 2) / VERTICAL_SCALE),
  };
}

/** Stands a retaining wall by the ground either side of where it's drawn. */
async function hold(piece, ground) {
  const { points } = piece;

  const sides = await Promise.all(
    points.map(([e, n], i) => {
      const [ae, an] = points[Math.max(0, i - 1)];
      const [be, bn] = points[Math.min(points.length - 1, i + 1)];
      const length = Math.hypot(be - ae, bn - an) || 1;
      const ne = ((bn - an) / length) * RETAINING_PROBE;
      const nn = (-(be - ae) / length) * RETAINING_PROBE;

      return Promise.all([ground(e - ne, n - nn), ground(e + ne, n + nn)]);
    })
  );

  const line = points.map((p) => p[2]);
  const wall = retained(line, sides, piece.height);

  piece.height = wall.height;
  piece.points = points.map(([e, n], i) => [e, n, wall.ground[i]]);
}

/** Cell size of the buildings' grid, m. */
const CELL = 50;

/** Outlines on a grid, for lookups. */
function gridOf(rings) {
  const grid = new Map();

  for (const ring of rings) {
    let [minE, minN, maxE, maxN] = [Infinity, Infinity, -Infinity, -Infinity];

    for (const [e, n] of ring) {
      minE = Math.min(minE, e);
      maxE = Math.max(maxE, e);
      minN = Math.min(minN, n);
      maxN = Math.max(maxN, n);
    }

    const building = { ring, box: [minE, minN, maxE, maxN] };

    for (
      let cx = Math.floor(minE / CELL);
      cx <= Math.floor(maxE / CELL);
      cx++
    ) {
      for (
        let cy = Math.floor(minN / CELL);
        cy <= Math.floor(maxN / CELL);
        cy++
      ) {
        const key = `${cx},${cy}`;
        let list = grid.get(key);

        if (!list) grid.set(key, (list = []));
        list.push(building);
      }
    }
  }

  return grid;
}

/** OSM building footprints, outer rings in NZTM. */
async function loadBuildings() {
  const { elements } = JSON.parse(await readFile(BUILDINGS, "utf8"));
  const rings = [];

  for (const { type, geometry } of elements) {
    if (type !== "way" || !geometry || geometry.length < 4) continue;
    rings.push(geometry.map(({ lat, lon }) => toNztm(lat, lon)));
  }

  console.log(`buildings: ${rings.length}`);

  return gridOf(rings);
}

/** Whether (e, n) is inside ring, by crossings; worked from its first corner. */
export function inside(ring, e, n) {
  const [oe, on] = ring[0];
  const x = e - oe;
  const y = n - on;
  let within = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0] - oe;
    const yi = ring[i][1] - on;
    const xj = ring[j][0] - oe;
    const yj = ring[j][1] - on;

    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      within = !within;
    }
  }

  return within;
}

function inBuilding(grid, e, n) {
  const list = grid.get(`${Math.floor(e / CELL)},${Math.floor(n / CELL)}`);

  return (
    list?.some(
      ({ ring, box }) =>
        e >= box[0] &&
        e <= box[2] &&
        n >= box[1] &&
        n <= box[3] &&
        inside(ring, e, n)
    ) ?? false
  );
}

/** The outlines whose boxes are within `reach` of (e, n). */
function near(grid, e, n, reach) {
  const found = new Set();

  for (
    let cx = Math.floor((e - reach) / CELL);
    cx <= Math.floor((e + reach) / CELL);
    cx++
  ) {
    for (
      let cy = Math.floor((n - reach) / CELL);
      cy <= Math.floor((n + reach) / CELL);
      cy++
    ) {
      for (const { ring, box } of grid.get(`${cx},${cy}`) ?? []) {
        if (
          e >= box[0] - reach &&
          e <= box[2] + reach &&
          n >= box[1] - reach &&
          n <= box[3] + reach
        ) {
          found.add(ring);
        }
      }
    }
  }

  return [...found];
}

// --- Lines ---

/** `points` ([e, n]) with extra points so no piece is longer than `step`. */
export function densify(points, step) {
  const out = [points[0]];

  for (let i = 1; i < points.length; i++) {
    const [ae, an] = points[i - 1];
    const [be, bn] = points[i];
    const pieces = Math.max(1, Math.ceil(Math.hypot(be - ae, bn - an) / step));

    for (let k = 1; k <= pieces; k++) {
      out.push([ae + ((be - ae) * k) / pieces, an + ((bn - an) * k) / pieces]);
    }
  }

  return out;
}

/**
 * `points` ([e, n, ground]) of a straight line, without those the ground runs
 * within `slack` m of straight past.
 */
export function thin(points, slack) {
  const [first, last] = [points[0], points.at(-1)];
  let worst = 0;
  let at = 0;

  for (let i = 1; i < points.length - 1; i++) {
    const t = i / (points.length - 1);
    const off = Math.abs(points[i][2] - first[2] - (last[2] - first[2]) * t);

    if (off > worst) [worst, at] = [off, i];
  }

  if (worst <= slack) return [first, last];

  return [
    ...thin(points.slice(0, at + 1), slack),
    ...thin(points.slice(at), slack).slice(1),
  ];
}

/**
 * Runs of `points` whose pieces all pass `keep(a, b)`: a line broken where
 * it crosses a building, or the sea.
 */
export function runs(points, keep) {
  const out = [];
  let run = [points[0]];

  for (let i = 1; i < points.length; i++) {
    if (keep(points[i - 1], points[i])) {
      run.push(points[i]);
    } else {
      if (run.length > 1) out.push(run);
      run = [points[i]];
    }
  }

  if (run.length > 1) out.push(run);

  return out;
}

/**
 * The corners ([e, n]) of a square `width` by `depth`, `turn` radians round
 * from east, in order round it.
 */
export function corners([x, y], width, depth, turn) {
  const [ux, uy] = [(Math.cos(turn) * width) / 2, (Math.sin(turn) * width) / 2];

  const [vx, vy] = [
    (-Math.sin(turn) * depth) / 2,
    (Math.cos(turn) * depth) / 2,
  ];

  return [
    [x - ux - vx, y - uy - vy],
    [x + ux - vx, y + uy - vy],
    [x + ux + vx, y + uy + vy],
    [x - ux + vx, y - uy + vy],
  ];
}

/** A file of rows of `width` float32s. */
async function rowsOf(file, width) {
  const bytes = await readFile(file);

  const values = new Float32Array(
    bytes.buffer,
    bytes.byteOffset,
    bytes.length / 4
  );

  return Array.from({ length: values.length / width }, (_, i) =>
    values.subarray(i * width, (i + 1) * width)
  );
}

/**
 * The pieces with none on a road the scene draws: moved to its edge, or cut
 * where they cross it (kerbside.ts).
 */
async function offRoads(pieces, [east, north]) {
  const cm = (v) => Math.round(v * 100) / 100;
  const before = path.join(CACHE_DIR, "lines.json");
  const after = path.join(CACHE_DIR, "lines-moved.json");

  await writeFile(
    before,
    JSON.stringify(
      pieces.map(({ kind, points }) => [
        kind,
        points.map(([e, n, h]) => [cm(e - east), cm(north - n), cm(h)]),
      ])
    )
  );
  await promisify(execFile)(
    path.join(ROOT, "node_modules/.bin/jiti"),
    ["scripts/details/kerbside.ts", before, after],
    { cwd: ROOT, maxBuffer: 1 << 26 }
  );

  const changed = new Map(JSON.parse(await readFile(after, "utf8")));
  const gone = [...changed.values()].filter((lines) => !lines.length).length;

  console.log(
    `off the roads: ${changed.size - gone} lines moved or cut, ${gone} left out`
  );

  return pieces.flatMap((piece, i) =>
    changed.has(i)
      ? changed.get(i).map((points) => ({
          ...piece,
          points: points.map(([x, z, h]) => [x + east, north - z, h]),
        }))
      : [piece]
  );
}

async function main() {
  const osm = await loadOsm();

  if (process.argv.includes("--fetch")) return;

  const { manifest, groundHeight } = await createGroundSampler(
    TERRAIN,
    sampleHeight
  );

  const { origin, encoding } = manifest;

  // Past the terrain, as the sea: left out.
  const ground = async (e, n) => (await groundHeight(e, n)) ?? -Infinity;

  const buildings = await loadBuildings();
  const grounds = await loadPublic();
  const publicGrid = gridOf(grounds);
  const campuses = JSON.parse(await readFile(CAMPUSES, "utf8"));
  const parks = gridOf(plannedGrounds());
  const gone = unfenced();

  /** Whether what the photos show at a point is in a park, not a yard. */
  const inPark = (point) =>
    onCampus(
      point,
      near(parks, ...point, 0).map((ring) => ({ ring }))
    );

  const ways = osm.elements.filter(
    (e) => e.type === "way" && e.geometry?.length > 1 && e.tags?.barrier
  );

  // Bridges' and decks' rails would hang off the ground under them.
  const grounded = ways.filter(
    ({ tags }) => !tags.bridge && !(Number(tags.layer) > 0) && !tags.tunnel
  );

  console.log(
    `ways: ${ways.length}, ${ways.length - grounded.length} off the ground`
  );

  /** Pieces of line, each in one chunk: { chunk, kind, height, points }. */
  const pieces = [];
  const tally = {};
  const skipped = { building: 0, sea: 0, steep: 0, grounds: 0, parks: 0 };

  /** Cuts a line into chunks, by each piece's middle; a point on a chunk's
   * edge starts the next one too, so the line stays whole. */
  function chunked(run, kind, height) {
    let current = null;
    let line = null;

    for (let i = 1; i < run.length; i++) {
      const [ae, an] = run[i - 1];
      const [be, bn] = run[i];
      const x = (ae + be) / 2 - origin[0];
      const z = -((an + bn) / 2 - origin[1]);
      const chunk = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;

      if (chunk !== current) {
        current = chunk;
        line = { chunk, kind: KIND[kind], height, points: [run[i - 1]] };
        pieces.push(line);
      }

      line.points.push(run[i]);
    }
  }

  // Those in the suburbs' parks that aren't mapped say what they are.
  const barriers = [
    ...grounded.map(({ tags, geometry }) => ({
      tags,
      outline: geometry.map(({ lat, lon }) => toNztm(lat, lon)),
    })),
    ...plannedFences(),
  ];

  for (const { tags, outline, ...planned } of barriers) {
    const [me, mn] = outline[Math.floor(outline.length / 2)];
    const town = near(buildings, me, mn, TOWN_REACH).length > 0;

    const grand =
      town && grounds.some((ring) => beside(outline, ring, PUBLIC_REACH));

    const { kind, height } = tags ? classify(tags, town, grand) : planned;
    const points = densify(outline, STEP);

    // Ground under every point.
    const heights = await Promise.all(points.map(([e, n]) => ground(e, n)));

    const kept = runs(
      points.map((p, i) => [...p, heights[i]]),
      (a, b) => {
        const [e, n] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

        if (a[2] < SEA || b[2] < SEA) {
          skipped.sea++;

          return false;
        }

        if (inBuilding(buildings, e, n)) {
          skipped.building++;

          return false;
        }

        // What's there has its own walls and rails.
        if (MODELLED.some((ring) => inside(ring, e, n))) {
          skipped.grounds++;

          return false;
        }

        // A park's plan has what's really there.
        if (tags && gone.some((ring) => inside(ring, e, n))) {
          skipped.parks++;

          return false;
        }

        return true;
      }
    );

    tally[kind] = (tally[kind] ?? 0) + 1;

    for (const run of kept) chunked(run, kind, height);
  }

  // The photos' fences, ends and height, already clear of the buildings.
  const yards = await rowsOf(YARDS, 5);
  tally.yard = 0;

  for (const [ax, ay, bx, by, height] of yards) {
    const middle = [(ax + bx) / 2 + origin[0], (ay + by) / 2 + origin[1]];

    const own = near(publicGrid, ...middle, GROUNDS_REACH);
    const others = near(buildings, ...middle, GROUNDS_REACH);

    if (
      inGrounds(middle, own, others) ||
      onCampus(middle, campuses) ||
      MODELLED.some((ring) => inside(ring, ...middle))
    ) {
      skipped.grounds++;
      continue;
    }

    const places = densify(
      [
        [ax, ay],
        [bx, by],
      ],
      STEP
    ).map(([x, y]) => [x + origin[0], y + origin[1]]);

    if (inPark(middle) || mostlyIn(places, gone)) {
      skipped.parks++;
      continue;
    }

    tally.yard++;
    const points = [];

    for (const at of places) points.push([...at, await ground(...at)]);

    const there = (a, b) =>
      a[2] >= SEA &&
      b[2] >= SEA &&
      !gone.some(
        (ring) => inside(ring, a[0], a[1]) || inside(ring, b[0], b[1])
      );

    for (const run of runs(points, there)) {
      chunked(thin(run, FLAT), "yard", height);
    }
  }

  // What's in the yards. All of a deck's at one level, over its highest
  // ground.
  const names = Object.keys(KIND);
  const placed = [];
  const levels = new Map();

  for (const row of await rowsOf(BUILT, 8)) {
    const [kind, x, y, width, depth, turn, height, deck] = row;

    if (inPark([x + origin[0], y + origin[1]])) {
      skipped.parks++;
      continue;
    }

    const points = [];

    for (const [px, py] of corners([x, y], width, depth, turn)) {
      const at = [px + origin[0], py + origin[1]];
      points.push([...at, await ground(...at)]);
    }

    const grounds = points.map((p) => p[2]);
    const [low, top] = [Math.min(...grounds), Math.max(...grounds)];

    if (low < SEA || top - low > DECK_DROP || width + depth > 2 * PAD) {
      skipped.steep++;
      continue;
    }

    if (kind === KIND.deck) {
      levels.set(deck, Math.max(levels.get(deck) ?? -Infinity, top));
    }

    placed.push({ kind, x, y, height, deck, points, low, top });
  }

  for (const { kind, x, y, height, deck, points, low, top } of placed) {
    const level = kind === KIND.deck ? levels.get(deck) : top;

    if (level - low > DECK_DROP) {
      skipped.steep++;
      continue;
    }

    const chunk = `${Math.floor(x / CHUNK)},${Math.floor(-y / CHUNK)}`;
    pieces.push({ chunk, kind, height: height + level - top, points });
    tally[names[kind]] = (tally[names[kind]] ?? 0) + 1;
  }

  console.log("kinds:", tally, "skipped pieces:", skipped);

  // Chunks in order, their lines together.
  const byChunk = new Map();

  for (const piece of await offRoads(pieces, origin)) {
    if (piece.kind === KIND.retaining) await hold(piece, ground);
    let list = byChunk.get(piece.chunk);

    if (!list) byChunk.set(piece.chunk, (list = []));
    list.push(piece);
  }

  const chunks = [...byChunk.entries()]
    .map(([key, lines]) => ({ cell: key.split(",").map(Number), lines }))
    .sort((a, b) => a.cell[1] - b.cell[1] || a.cell[0] - b.cell[0]);

  // Tiles of TILE × TILE chunks, each its own file, fetched as the camera
  // comes near; the manifest says which there are, by a hash of each, so a
  // rebuilt tile gets a new URL.
  const tiles = new Map();

  for (const chunk of chunks) {
    const key = chunk.cell.map((c) => Math.floor(c / TILE)).join(",");
    let list = tiles.get(key);

    if (!list) tiles.set(key, (list = []));
    list.push(chunk);
  }

  await rm(TILE_DIR, { recursive: true, force: true });
  await rm(path.join(OUT_DIR, "fences.bin"), { force: true });
  await mkdir(TILE_DIR, { recursive: true });
  const listed = [];
  let total = 0;

  for (const [key, list] of tiles) {
    const [tx, tz] = key.split(",").map(Number);
    const bytes = encodeChunks(list, origin, encoding);
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 8);
    await writeFile(path.join(TILE_DIR, `${tx}_${tz}.bin`), bytes);
    listed.push([tx, tz, hash]);
    total += bytes.length;
  }

  listed.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  await writeFile(
    path.join(OUT_DIR, "fences.json"),
    JSON.stringify({ chunk: CHUNK, tile: TILE * CHUNK, tiles: listed })
  );

  const drawn = chunks.flatMap(({ lines }) => lines);
  const lines = drawn.length;
  const points = drawn.reduce((sum, p) => sum + p.points.length, 0);
  console.log(
    `fences: ${listed.length} tiles, ${chunks.length} chunks, ${lines} lines, ${points} points, ${(total / 1e6).toFixed(2)} MB`
  );
}

/** One tile's file: its chunks' lines, as the header describes. */
export function encodeChunks(chunks, origin, encoding) {
  const lineCount = chunks.reduce((sum, c) => sum + c.lines.length, 0);

  const pointCount = chunks.reduce(
    (sum, c) => sum + c.lines.reduce((s, l) => s + l.points.length, 0),
    0
  );

  const pointBytes = Math.ceil((pointCount * 6) / 4) * 4;
  const bytes = 24 + chunks.length * 12 + lineCount * 8 + pointBytes;
  const buffer = new ArrayBuffer(bytes);
  const view = new DataView(buffer);

  view.setUint32(0, 0x31434e46, true); // "FNC1"
  view.setFloat32(4, CHUNK, true);
  view.setUint32(8, chunks.length, true);
  view.setUint32(12, lineCount, true);
  view.setUint32(16, pointCount, true);
  view.setFloat32(20, PAD, true);
  let at = 24;
  let lineIndex = 0;

  for (const { cell, lines } of chunks) {
    view.setInt16(at, cell[0], true);
    view.setInt16(at + 2, cell[1], true);
    view.setUint32(at + 4, lineIndex, true);
    view.setUint32(at + 8, lines.length, true);
    at += 12;
    lineIndex += lines.length;
  }

  let pointIndex = 0;

  for (const { lines } of chunks) {
    for (const line of lines) {
      view.setUint32(at, pointIndex, true);
      view.setUint16(at + 4, line.points.length, true);
      view.setUint8(at + 6, line.kind);
      view.setUint8(at + 7, Math.min(255, Math.round(line.height * 10)));
      at += 8;
      pointIndex += line.points.length;
    }
  }

  const quantise = (value) => Math.min(65535, Math.max(0, Math.round(value)));
  const span = CHUNK + 2 * PAD;

  for (const { cell, lines } of chunks) {
    const [x0, z0] = [cell[0] * CHUNK, cell[1] * CHUNK];

    for (const line of lines) {
      for (const [e, n, h] of line.points) {
        const x = e - origin[0] - x0;
        const z = -(n - origin[1]) - z0;
        view.setUint16(at, quantise(((x + PAD) / span) * 65535), true);
        view.setUint16(at + 2, quantise(((z + PAD) / span) * 65535), true);
        view.setUint16(
          at + 4,
          quantise((h + encoding.offset) * encoding.scale),
          true
        );
        at += 6;
      }
    }
  }

  return Buffer.from(buffer);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
