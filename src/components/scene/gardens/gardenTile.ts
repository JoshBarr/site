import { random2 } from "../random";
import type { TileCache } from "../terrain/TileCache";
import { VERTICAL_SCALE } from "../terrain/scale";
import { packShrubs, type ShrubPose } from "../trees/shrubBatch";
import { gardenPlants } from "../vegetation/gardenPlants";
import type { Planted } from "../vegetation/PlantField";

/** A tile's side, and a chunk's, in cells of a metre. */
export const TILE_CELLS = 512;
export const CHUNK_CELLS = 64;

/** As in scripts/gardens/build_gardens.py: the least height, and a step, m. */
const LOWEST = 0.3;
const HEIGHTS = 0.32;

/** How far each kind's leaves reach from its middle at its usual height, m. */
const REACH = [0.7, 0.78, 0.68, 0.74, 0.72, 0.68];

/** Sunlit leaves in the photos to the darkest, as a share of the model's. */
const TONES = [1.16, 1, 0.88, 0.76];

/** Where a plant may stand across its cell, m: to one side, anywhere, or to
 * the other. */
const PLACES = [
  [0.05, 0.3],
  [0.14, 0.86],
  [0.7, 0.95],
];

function place(third: number, chance: number) {
  const [from, to] = PLACES[Math.min(third, 2)];

  return from + (to - from) * chance;
}

export interface GardenPlant {
  /** Into gardenPlants. */
  kind: number;
  /** Metres from its cell's corner, east and south. */
  x: number;
  z: number;
  /** Over the ground, m. */
  height: number;
  radius: number;
  tone: number;
}

/** What stands in a cell: `code` is its 16 bits, and x, z its place in the
 * world, m, so a plant's the same whichever chunk asks. */
export function gardenPlant(
  code: number,
  x: number,
  z: number
): GardenPlant | null {
  const kind = (code & 7) - 1;

  if (!gardenPlants[kind]) return null;

  const measured = LOWEST + ((code >> 3) & 7) * HEIGHTS;
  const vary = 0.86 + random2(x, z, 31) * 0.28;
  // What's taller than its kind grows has filled out with it.
  const size = Math.max(measured, 0.9) / 0.9;

  return {
    kind,
    x: place((code >> 8) & 3, random2(x, z, 32)),
    z: place((code >> 10) & 3, random2(x, z, 33)),
    height: measured * vary,
    radius: REACH[kind] * (0.9 + random2(x, z, 34) * 0.25) * size ** 0.35,
    tone: TONES[(code >> 6) & 3] * (0.84 + random2(x, z, 35) * 0.32),
  };
}

/** Plants a chunk of a tile on the terrain as it's drawn now. `full` is how
 * far off every plant's still drawn, m: beyond, fewer. */
export function gardenChunk(
  tile: ArrayBuffer,
  cx: number,
  cz: number,
  full: number,
  cache: Pick<TileCache, "heightAt">
): Planted {
  const cells = new Uint16Array(tile);

  if (cells.length !== TILE_CELLS ** 2) throw Error("Invalid garden tile size");

  const found = new Map<number, ShrubPose[]>();
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < CHUNK_CELLS ** 2; i++) {
    const gx = cx * CHUNK_CELLS + (i % CHUNK_CELLS);
    const gz = cz * CHUNK_CELLS + Math.floor(i / CHUNK_CELLS);

    const code =
      cells[(gz & (TILE_CELLS - 1)) * TILE_CELLS + (gx & (TILE_CELLS - 1))];

    const plant = code ? gardenPlant(code, gx, gz) : null;

    if (!plant) continue;
    const x = gx + plant.x;
    const z = gz + plant.z;
    const ground = cache.heightAt(x, z);

    if (ground === undefined) continue;

    const { kind, height, radius, tone } = plant;
    const { height: tall, root, radius: wide } = gardenPlants[kind];
    const y = ground * VERTICAL_SCALE;
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y + height);
    let plants = found.get(kind);

    if (!plants) found.set(kind, (plants = []));

    plants.push({
      x,
      y,
      z,
      height: height / (tall - root),
      width: radius / wide,
      turn: random2(gx, gz, 36) * 2 * Math.PI,
      tone,
      // A hedge is seen from further than what's planted in front of it.
      reach:
        (full * Math.max(height, 0.7) ** 0.5) / Math.sqrt(random2(gx, gz, 37)),
    });
  }

  return {
    patches: Array.from(found, ([kind, plants]) => packShrubs(kind, plants)),
    minY,
    maxY,
  };
}
