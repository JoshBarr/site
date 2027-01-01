import { readFileSync } from "node:fs";
import type { LakesFile } from "../../../src/components/scene/lakes/geometry";
import type {
  TileIndex,
  TileInfo,
} from "../../../src/components/scene/terrain/manifest";

// What's level in the city, which the terrain's samples round off at its edges:
// its courts, and the steps up its banks, from ../../terrain/level_ground.py, and
// its lakes' beds.

const LAKES = "public/lakes/lakes.json";
const MOVES = "scripts/terrain/level.json";

/** Coarser squares than this, m, are only seen from far over a lake. */
const COARSEST = 8;

/**
 * How far a lake's bed is under it at its shore, as a share of how far apart the
 * samples are, since they round the bank off further the coarser they are. And
 * how much deeper it gets a metre out from there, down to the most, m.
 *
 * The survey's flat where there was water, but its bank runs on inside the shore
 * that's mapped, and the samples round it off further out. So the ground
 * stood out of every lake, up to a metre high and 15 m from its edge. The
 * water can't be seen through, so how deep it is doesn't show.
 */
const SHALLOW = 0.2;
const SHELVES = 0.15;
const DEEPEST = 1.5;

/** [column, row, steps...]: samples that move, going east from the first. */
type Run = number[];

interface Lake {
  level: number;
  /** World metres east and south, each side from one corner to the next. */
  sides: [number, number, number, number][];
  west: number;
  east: number;
  north: number;
  south: number;
}

let moves: Record<string, Run[]> | undefined;
let lakes: Lake[] | undefined;

function readMoves(): Record<string, Run[]> {
  return (moves ??= JSON.parse(readFileSync(MOVES, "utf8")));
}

function readLakes({ origin }: TileIndex["manifest"]) {
  if (lakes) return lakes;
  const file: LakesFile = JSON.parse(readFileSync(LAKES, "utf8"));
  const east = file.origin[0] - origin[0];
  const north = file.origin[1] - origin[1];

  lakes = file.lakes.map(({ level, rings }): Lake => {
    const sides = rings.flatMap((ring) => {
      const corner = (k: number): [number, number] => [
        ring[(k * 2) % ring.length] + east,
        -ring[(k * 2 + 1) % ring.length] - north,
      ];

      return Array.from(
        { length: ring.length / 2 },
        (_, k): Lake["sides"][number] => [...corner(k), ...corner(k + 1)]
      );
    });

    const [xs, zs] = [sides.map(([x]) => x), sides.map(([, z]) => z)];

    return {
      level,
      sides,
      west: Math.min(...xs),
      east: Math.max(...xs),
      north: Math.min(...zs),
      south: Math.max(...zs),
    };
  });

  return lakes;
}

/** How far a place is from a lake's shore, m, or null if it isn't in it. */
function offShore({ sides }: Lake, x: number, z: number) {
  let inside = false;
  let near = Infinity;

  for (const [x0, z0, x1, z1] of sides) {
    const [dx, dz] = [x1 - x0, z1 - z0];

    if (z0 > z !== z1 > z && x < (dx * (z - z0)) / dz + x0) inside = !inside;

    const along =
      ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || Infinity);

    const t = Math.min(Math.max(along, 0), 1);
    near = Math.min(near, Math.hypot(x - x0 - t * dx, z - z0 - t * dz));
  }

  return inside ? near : null;
}

/** What there is of each in a tile, and where its samples are. */
function within(index: TileIndex, tile: TileInfo) {
  const { tileCells, apron } = index.manifest;
  const step = index.tileSize(tile.level) / tileCells;
  const [x, z] = index.tileOrigin(tile.level, tile.x, tile.y);
  const [west, north] = [x - apron * step, z - apron * step];
  const far = (index.samples - 1) * step;
  const column = tile.x * tileCells - apron;
  const row = tile.y * tileCells - apron;

  return {
    step,
    west,
    north,
    column,
    row,
    lakes:
      step > COARSEST
        ? []
        : readLakes(index.manifest).filter(
            (lake) =>
              lake.east > west &&
              lake.west < west + far &&
              lake.south > north &&
              lake.north < north + far
          ),
    runs: (readMoves()[tile.level] ?? []).filter(
      ([first, own, ...steps]) =>
        own >= row &&
        own < row + index.samples &&
        first < column + index.samples &&
        first + steps.length > column
    ),
  };
}

export function touchesLevel(index: TileIndex, tile: TileInfo) {
  const { lakes: nearby, runs } = within(index, tile);

  return nearby.length + runs.length > 0;
}

/**
 * How far the ground was moved under a place, m: for what's stood on the survey's
 * tiles, where there are no courts or steps (../../details/build_fences.mjs). In
 * NZTM.
 */
export function movedBy(index: TileIndex) {
  const { rootSize, tileCells, origin, encoding } = index.manifest;
  const all = new Map<number, Map<string, number>>();

  for (const [level, runs] of Object.entries(readMoves())) {
    const own = new Map<string, number>();

    for (const [first, row, ...steps] of runs)
      for (const [k, by] of steps.entries())
        if (by) own.set(first + k + "_" + row, by / encoding.scale);

    all.set(Number(level), own);
  }

  return (easting: number, northing: number) => {
    const x = easting - origin[0] + rootSize / 2;
    const z = origin[1] - northing + rootSize / 2;

    for (let level = index.maxLevel; level >= 0; level--) {
      const size = index.tileSize(level);

      if (!index.get(level, Math.floor(x / size), Math.floor(z / size)))
        continue;
      const own = all.get(level);

      if (!own) return 0;
      const [u, v] = [(x / size) * tileCells, (z / size) * tileCells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const at = (a: number, b: number) => own.get(i + a + "_" + (j + b)) ?? 0;
      const [s, t] = [u - i, v - j];

      return (
        (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) +
        (at(0, 1) * (1 - s) + at(1, 1) * s) * t
      );
    }

    return 0;
  };
}

/**
 * Levels a tile's courts and steps, and puts its lakes' beds under their water,
 * but for where there's something `built` on a sample: a tank's mapped as water.
 */
export function levelGround(
  index: TileIndex,
  tile: TileInfo,
  heights: Uint8Array,
  built: (sample: number) => boolean
) {
  const { samples, manifest } = index;
  const { offset, scale } = manifest.encoding;
  const { step, west, north, column, row, ...found } = within(index, tile);

  const put = (at: number, packed: number) => {
    heights[at] = packed >> 8;
    heights[at + 1] = packed & 255;
  };

  for (const [first, own, ...steps] of found.runs)
    for (const [k, by] of steps.entries()) {
      const i = first + k - column;

      if (!by || i < 0 || i >= samples) continue;
      const at = 2 * ((own - row) * samples + i);
      put(at, heights[at] * 256 + heights[at + 1] + by);
    }

  for (const lake of found.lakes) {
    const left = Math.max(0, Math.ceil((lake.west - west) / step));
    const top = Math.max(0, Math.ceil((lake.north - north) / step));
    const right = Math.min(samples - 1, (lake.east - west) / step);
    const bottom = Math.min(samples - 1, (lake.south - north) / step);

    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const off = offShore(lake, west + i * step, north + j * step);

        if (off === null) continue;
        const deep = Math.min(SHALLOW * step + off * SHELVES, DEEPEST);
        const bed = Math.round((lake.level - deep + offset) * scale);
        const at = 2 * (j * samples + i);

        if (heights[at] * 256 + heights[at + 1] > bed && !built(at / 2))
          put(at, bed);
      }
  }
}
