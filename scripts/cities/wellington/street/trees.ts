import { readFileSync } from "node:fs";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";
import {
  bandEnd,
  TREE_BYTES,
  TreeIndex,
  type TreesManifest,
} from "../../../../src/components/scene/trees/manifest";
import { readFits } from "../../../trees/fits";
import { leftOut, readMeasured, stood } from "../../../trees/measured";
import type { Spot, Seen } from "./types";

// The street trees OpenStreetMap has that the scene doesn't: the lidar's
// survey takes one that's beside a wall for the wall, and loses the ones it
// has in the road. Each goes up at its mapped trunk.

/** A crown this near a trunk is that tree, or has swallowed it, m. */
const SAME = 2.6;

/** And this much of its own radius. */
const UNDER = 0.75;

/** A young tree's height, where the lidar's too old to have it, m. */
const YOUNG = 3.6;

/** Taller than this it's read the wall behind. */
const TALLEST = 15;
const WALLED = 7;

/** How far one's moved to be off the road, m. */
const OFF = 1.2;

type Mapped = [
  e: number,
  n: number,
  height: number,
  wide: number,
  needles: number,
];

/** Where the survey's trees are drawn, in metres east and north of `origin`. */
function drawn([east, north]: readonly [number, number]) {
  const manifest: TreesManifest & { roadExclusions: Record<string, number[]> } =
    JSON.parse(readFileSync("public/roads/wellington/trees.json", "utf8"));

  const { fits } = readFits();
  const changes = { ...readMeasured(manifest.version), fits };
  const found: [e: number, n: number, radius: number][] = [];

  for (const tile of new TreeIndex(manifest).tiles) {
    const [x, z] = [
      tile.minX + manifest.origin[0] - east,
      manifest.origin[1] - tile.minZ - north,
    ];

    if (x > 900 || x + tile.size < -800 || z < -1300 || z - tile.size > 1300)
      continue;

    const left = new Set([
      ...(manifest.roadExclusions[tile.key] ?? []),
      ...leftOut(tile.key, changes),
    ]);

    let start = 0;

    for (const [band, fraction] of manifest.bands.entries()) {
      const end = bandEnd(tile.count, fraction);

      if (end === start) continue;
      const bytes = readFileSync(`public/trees/${band}/${tile.key}.bin`);

      const data = stood(
        bytes,
        start,
        tile,
        changes,
        manifest.encoding.kindBits
      );

      for (let i = 0; i < data.length; i += TREE_BYTES / 2) {
        if (left.has(start + i / (TREE_BYTES / 2))) continue;
        found.push([
          x + (data[i] * tile.size) / 65535,
          z - (data[i + 1] * tile.size) / 65535,
          (data[i + 3] & 0xff) * manifest.encoding.radiusStep,
        ]);
      }

      start = end;
    }
  }

  return found;
}

export function missingTrees(
  mapped: Mapped[],
  origin: readonly [number, number],
  look: (spot: Spot) => Seen,
  skip: (spot: Spot) => boolean
) {
  const near = new Map<string, [number, number, number][]>();
  const cell = (v: number) => Math.floor(v / 10);

  const put = (own: [number, number, number]) => {
    const key = cell(own[0]) + "_" + cell(own[1]);
    near.set(key, [...(near.get(key) ?? []), own]);
  };

  drawn(origin).forEach(put);

  const taken = ([e, n]: Spot, radius: number) =>
    [-1, 0, 1].some((i) =>
      [-1, 0, 1].some((j) =>
        near
          .get(cell(e) + i + "_" + (cell(n) + j))
          ?.some(
            ([x, y, r]) =>
              Math.hypot(x - e, y - n) <
              Math.max(SAME, r * UNDER, radius * UNDER)
          )
      )
    );

  const rows: (string | number)[][] = [];

  for (const [e, n, seen, wide, needles] of mapped) {
    // Hard up against a wall the lidar has the wall.
    const walled = seen > TALLEST;
    const height = walled ? WALLED : seen < 2.2 ? YOUNG : seen;

    const radius = Math.min(
      Math.max(walled ? 0 : wide, height * 0.24),
      height * 0.42,
      4.2
    );

    if (skip([e, n]) || taken([e, n], radius * 0.6)) continue;
    let spot: Spot | undefined;

    for (let r = 0; r <= OFF && !spot; r += 0.3)
      for (let k = 0; k < (r ? 12 : 1) && !spot; k++) {
        const turn = (k * Math.PI) / 6;
        const own: Spot = [e + Math.cos(turn) * r, n + Math.sin(turn) * r];
        const { blocked, road } = look(own);

        if (!blocked && !road) spot = own;
      }

    if (!spot) continue;
    put([...spot, radius]);

    const kind = needles
      ? "rimu"
      : radius / height > 0.36
        ? "pōhutukawa"
        : "māhoe";

    rows.push([
      Math.round((origin[0] + spot[0]) * 10) / 10,
      Math.round((origin[1] + spot[1]) * 10) / 10,
      Math.round((look(spot).y / VERTICAL_SCALE) * 100) / 100,
      Math.round(height * 10) / 10,
      Math.round(radius * 10) / 10,
      kind,
    ]);
  }

  return rows;
}
