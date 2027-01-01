import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { Matrix4 } from "three/webgpu";
import { readPack } from "../../../../src/components/scene/assets/modelPack";
import type {
  Detail,
  DetailManifest,
} from "../../../../src/components/scene/details/types";
import { NONE, type Plan } from "../../../placement/drawn";

// The wharves' decks as they're drawn, which the ground knows nothing of: out
// there it's the sea bed.

const ROOT = "public/scenery/details/";

/** What of the waterfront's own models there is to stand on. */
const DECKS = /^(wharf|deck)$|waterfront's paving$|^Odlins Plaza's paving$/;

/** A surface steeper than this isn't a deck: how far up its normal points. */
const LEVEL = 0.9;

/** A box smaller than this is something on a deck, m. */
const SMALL = 1;

const manifest: DetailManifest = JSON.parse(
  readFileSync(ROOT + "manifest.json", "utf8")
);

const pages = manifest.pages.map(({ key }) =>
  readPack<Detail[]>(
    new Uint8Array(brotliDecompressSync(readFileSync(ROOT + key + ".bin")))
      .buffer
  )
);

/**
 * How high the decks are over a square, as drawn, m; NONE off them. Raises
 * `roofs` by what's fixed to them.
 */
export function decks(plan: Plan, roofs: Float32Array) {
  const top = new Float32Array(plan.cells ** 2).fill(NONE);

  const lay = (
    p: ArrayLike<number>,
    [a, b, c]: [number, number, number],
    on: Float32Array
  ) => {
    const at = (i: number) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
    const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = [at(a), at(b), at(c)];
    const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
    const [vx, vy, vz] = [cx - ax, cy - ay, cz - az];

    const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];

    if (Math.abs(normal[1]) < LEVEL * Math.hypot(...normal)) return;
    plan.triangle(p, a, b, c, (cell, y) => {
      if (y > on[cell]) on[cell] = y;
    });
  };

  const matrix = new Matrix4();

  for (const { metadata, geometry } of pages)
    for (const { id, name, position, yaw = 0 } of metadata) {
      if (!DECKS.test(name)) continue;
      const shape = geometry(id);
      const places = shape.getAttribute("matrix");

      const stands = new Matrix4().makeRotationY(yaw).setPosition(...position);

      for (let i = 0; i < (places?.count ?? 1); i++) {
        if (places) matrix.fromArray(places.array, i * 16);
        else matrix.identity();

        const { elements: m } = matrix;

        // A unit box's half sides, along and across.
        const small =
          places &&
          2 * Math.min(Math.hypot(m[0], m[2]), Math.hypot(m[8], m[10])) < SMALL;

        const solid = shape.clone().applyMatrix4(matrix.premultiply(stands));

        const { array, count } = solid.getAttribute("position");
        const order = solid.index?.array;

        for (let k = 0; k < (order?.length ?? count); k += 3)
          lay(
            array,
            order ? [order[k], order[k + 1], order[k + 2]] : [k, k + 1, k + 2],
            small ? roofs : top
          );
      }
    }

  return top;
}
