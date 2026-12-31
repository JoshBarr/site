import obstacles from "../../../public/roads/wellington/obstacles.json";
import roads from "../../buildings/road_structures.json";
import {
  EXTRA_SIZE,
  type BuildingData,
} from "../../../src/components/scene/buildings/decode";

export const blocked: Record<string, number[][]> = obstacles;

// Keep the original tiles intact for the regional view. Check both the
// seed and the location so a changed survey cannot hide a distant building.
export function clearStreetObstructions(key: string, data: BuildingData) {
  const exclusions = blocked[key];

  if (!exclusions) return;
  const { position, extra, index } = data;
  let to = 0;

  for (let i = 0; i < index.length; i += 3) {
    const v = index[i];
    const seed = extra[v * EXTRA_SIZE + 1];

    // Every corner has to be there: a shelter's model can share its number
    // with the house behind it, and a wall of that can start beside it.
    const skip = exclusions.some(
      ([id, x, z, reach = 4.1]) =>
        seed === id &&
        [v, index[i + 1], index[i + 2]].every(
          (corner) =>
            Math.abs(position[corner * 3] - x) < reach &&
            Math.abs(position[corner * 3 + 2] - z) < reach
        )
    );

    if (skip) continue;
    index[to++] = v;
    index[to++] = index[i + 1];
    index[to++] = index[i + 2];
  }

  if (to !== index.length) {
    data.index = index.slice(0, to);
    // Compaction moved triangles across the worker's block boundaries.
    data.blocks = undefined;
  }
}

/**
 * Banks beside a road that never reach it, so what lists the rest doesn't find
 * them: the terraces of Pukeahu park on either side of the way into the Arras
 * Tunnel. The terrain has them, with their lamps, paths and beds, which these
 * flat-topped slabs bury. By eye, off the aerial photos of 2025.
 */
const BANKS = [
  [874.4, 1446, 972.1, 1516],
  [893.9, 1402, 1017.4, 1481.1],
];

const structures: number[][] = [...roads, ...BANKS];

/**
 * A corner this far out of a road model's box is still in it, m: as surveyed,
 * and in the levels for further off, where corners have been merged.
 */
const LOOSE = 0.6;
const MERGED = 4;

/** With this much of a box's length and width, what's in it is the model. */
const SPAN = 0.8;

const within = (box: number[], x: number, z: number, loose: number) =>
  x > box[0] - loose &&
  z > box[1] - loose &&
  x < box[2] + loose &&
  z < box[3] + loose;

/** The council's models of roads with any of themselves in a tile's bounds. */
export const structuresIn = ({
  minX,
  minZ,
  maxX,
  maxZ,
}: Record<"minX" | "minZ" | "maxX" | "maxZ", number>) =>
  structures.filter(
    (box) => box[0] < maxX && box[2] > minX && box[1] < maxZ && box[3] > minZ
  );

/**
 * Leaves out the council's models of bridges, ramps and embankments, where
 * the scene has roads of its own (../../placement/structures.ts). By place
 * and size, since a seed changes with a roof's colour. Whether a light was one
 * of theirs, for it to go too.
 */
export function clearRoadStructures(
  data: Pick<BuildingData, "position" | "extra" | "index" | "blocks">,
  boxes: number[][] = structures,
  simplified = false
) {
  const loose = simplified ? MERGED : LOOSE;
  const { position, extra, index } = data;
  const gone = new Map<number, number[][]>();
  const drop = new Set<number>();

  for (const box of boxes) {
    const own = new Map<number, { faces: number[]; span: number[] }>();

    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i], index[i + 1], index[i + 2]];

      if (
        !corners.every((v) =>
          within(box, position[v * 3], position[v * 3 + 2], loose)
        )
      )
        continue;
      const seed = extra[corners[0] * EXTRA_SIZE + 1];
      let model = own.get(seed);

      if (!model) {
        model = {
          faces: [],
          span: [Infinity, Infinity, -Infinity, -Infinity],
        };
        own.set(seed, model);
      }

      model.faces.push(i);

      for (const v of corners) {
        const [x, z] = [position[v * 3], position[v * 3 + 2]];
        const { span } = model;
        span[0] = Math.min(span[0], x);
        span[1] = Math.min(span[1], z);
        span[2] = Math.max(span[2], x);
        span[3] = Math.max(span[3], z);
      }
    }

    for (const [seed, { faces, span }] of own) {
      // A shed under a bridge is in its box too.
      if (
        span[2] - span[0] < SPAN * (box[2] - box[0]) ||
        span[3] - span[1] < SPAN * (box[3] - box[1])
      )
        continue;

      for (const i of faces) drop.add(i);
      gone.set(seed, [...(gone.get(seed) ?? []), box]);
    }
  }

  const theirs = (seed: number, x: number, z: number) =>
    gone.get(seed)?.some((box) => within(box, x, z, loose)) ?? false;

  if (!drop.size) return theirs;
  let to = 0;

  for (let i = 0; i < index.length; i += 3) {
    if (drop.has(i)) continue;
    index[to++] = index[i];
    index[to++] = index[i + 1];
    index[to++] = index[i + 2];
  }

  data.index = index.slice(0, to);
  data.blocks = undefined;

  return theirs;
}
