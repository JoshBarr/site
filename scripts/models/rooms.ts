import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { Rays } from "./rays";

// A building modelled by hand, taken apart into what's drawn of it from any
// distance and what's only drawn from close to: the rooms behind its glass.
//
// Nothing in a model says which is which. Its rooms are whatever can't be seen
// from outside once its glass is made solid, so it's looked at like that: from
// a place on each face out in every direction, and then back in from all round,
// for the ones that only a corner of shows. A face that's seen neither way is
// in a room. One that's seen through an open doorway isn't.

export type Vec = [number, number, number];

/** Ways out of a face that are tried, all round but for steeply down. */
const WAYS = 72;
const STEEPEST = -0.75;

/** Another place on a face is tried for each of these, m2, up to so many. */
const EACH = 1.5;
const MOST = 14;

/**
 * And ways it's looked at from outside, by so many places each way, from this
 * far past it, m: clear of any building that it's only a part of.
 */
const LOOKS = 90;
const PLACES = 48;
const BACK = 400;

/** Nobody looks up from under the ground, this far below a model's own, m. */
const GROUND = -0.5;

/** A shape's numbers of one kind. */
export const array = (shape: BufferGeometry, name: string) => {
  const { array } = shape.getAttribute(name);

  if (!(array instanceof Float32Array)) throw Error("Expected floats: " + name);

  return array;
};

/** All round, as evenly as that many can be. */
const ALL_ROUND = Array.from({ length: WAYS }, (_, i): Vec => {
  const y = STEEPEST + ((1 - STEEPEST) * (i + 0.5)) / WAYS;
  const out = Math.sqrt(1 - y * y);
  const turn = i * Math.PI * (3 - Math.sqrt(5));

  return [Math.cos(turn) * out, y, Math.sin(turn) * out];
});

/** Several shapes' corners, one after another. */
export function together(...parts: Float32Array[]) {
  const all = new Float32Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;

  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }

  return all;
}

/** Whether each triangle can be seen from outside, given what's `solid`. */
function seenFrom(corners: Float32Array, solid: Rays) {
  const count = corners.length / 9;
  const seen = new Uint8Array(count);
  const low = [Infinity, Infinity];
  const high = [-Infinity, -Infinity];

  for (let i = 0; i < corners.length; i += 3)
    for (const k of [0, 1]) {
      low[k] = Math.min(low[k], corners[i + 2 * k]);
      high[k] = Math.max(high[k], corners[i + 2 * k]);
    }

  const open = (p: Vec, way: Vec) => {
    if (way[1] < 0) {
      // It has to be out from under the building before it's at the ground.
      const along = (GROUND - p[1]) / way[1];
      const x = p[0] + way[0] * along;
      const z = p[2] + way[2] * along;

      if (
        along <= 0 ||
        (x > low[0] && x < high[0] && z > low[1] && z < high[1])
      )
        return false;

      return solid.first(p, way, along, true) < 0;
    }

    return solid.first(p, way, Infinity, true) < 0;
  };

  // The way out of the last one is as good a guess as any for the next.
  let guess = 0;

  for (let t = 0; t < count; t++) {
    const [a, b, c] = [0, 3, 6].map((k): Vec => [
      corners[9 * t + k],
      corners[9 * t + k + 1],
      corners[9 * t + k + 2],
    ]);

    const place = (u: number, v: number): Vec => [
      a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v,
      a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v,
      a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v,
    ];

    const [ux, uy, uz] = b.map((v, k) => v - a[k]);
    const [vx, vy, vz] = c.map((v, k) => v - a[k]);

    const area =
      Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;

    const places = [
      place(1 / 3, 1 / 3),
      place(0.06, 0.06),
      place(0.88, 0.06),
      place(0.06, 0.88),
    ];

    for (let i = 1; i <= Math.min(MOST, area / EACH); i++) {
      const [u, v] = [(i * 0.7548776662) % 1, (i * 0.5698402909) % 1];
      places.push(u + v > 1 ? place(1 - u, 1 - v) : place(u, v));
    }

    for (let i = 0; i < WAYS && !seen[t]; i++) {
      const way = (guess + i) % WAYS;

      if (places.some((p) => open(p, ALL_ROUND[way]))) {
        seen[t] = 1;
        guess = way;
      }
    }
  }

  return seen;
}

/** Marks what's seen of some triangles, the first in `solid`, from all round. */
function glimpsed(corners: Float32Array, solid: Rays, seen: Uint8Array) {
  const low: Vec = [Infinity, Infinity, Infinity];
  const high: Vec = [-Infinity, -Infinity, -Infinity];

  for (let i = 0; i < corners.length; i++) {
    low[i % 3] = Math.min(low[i % 3], corners[i]);
    high[i % 3] = Math.max(high[i % 3], corners[i]);
  }

  const middle = low.map((v, k) => (v + high[k]) / 2);
  const reach = Math.hypot(...low.map((v, k) => high[k] - v)) / 2;

  for (let i = 0; i < LOOKS; i++) {
    // Mostly from low down, where people are.
    const up = 0.01 + 0.98 * ((i + 0.5) / LOOKS) ** 1.6;
    const flat = Math.sqrt(1 - up * up);
    const turn = i * Math.PI * (3 - Math.sqrt(5));
    const [x, z] = [Math.cos(turn), Math.sin(turn)];
    const way: Vec = [-x * flat, -up, -z * flat];

    for (let j = 0; j < PLACES * PLACES; j++) {
      // Between the places it's looked at from the last way.
      const [column, row] = [j % PLACES, Math.floor(j / PLACES)];
      const u = ((column + ((i * 0.7549) % 1)) / PLACES) * 2 - 1;
      const v = ((row + ((i * 0.5698) % 1)) / PLACES) * 2 - 1;

      if (u * u + v * v > 1) continue;

      const from: Vec = [
        middle[0] - way[0] * (reach + BACK) + (-z * u - x * up * v) * reach,
        middle[1] - way[1] * (reach + BACK) + flat * v * reach,
        middle[2] - way[2] * (reach + BACK) + (x * u - z * up * v) * reach,
      ];

      const first = solid.first(from, way);

      if (first >= 0 && first < seen.length) seen[first] = 1;
    }
  }
}

/** The triangles of a shape that `wanted` says are, by themselves. */
function pick(shape: BufferGeometry, wanted: (t: number) => boolean) {
  const picked = new BufferGeometry();

  for (const [name, { itemSize }] of Object.entries(shape.attributes))
    picked.setAttribute(
      name,
      new BufferAttribute(
        array(shape, name).filter((_, i) =>
          wanted(Math.floor(i / (3 * itemSize)))
        ),
        itemSize
      )
    );

  return picked;
}

/**
 * Takes a model's rooms out of it. `around` is what the council's city has by
 * it, which some models are only the front of: nine numbers a triangle, about
 * the model's own place.
 */
export function withoutRooms(
  solid: BufferGeometry,
  glass: BufferGeometry | undefined,
  around: Float32Array
) {
  if (!glass) return { shell: solid };
  const corners = array(solid, "position");

  const all = new Rays(together(corners, array(glass, "position"), around));
  const seen = seenFrom(corners, all);
  glimpsed(corners, all, seen);

  if (!seen.includes(0)) return { shell: solid };

  // A box of solid glass has nothing else that's seen, and is all its rooms.
  return {
    shell: seen.includes(1) ? pick(solid, (t) => !!seen[t]) : undefined,
    rooms: pick(solid, (t) => !seen[t]),
  };
}
