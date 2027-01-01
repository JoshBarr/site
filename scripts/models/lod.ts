import { MeshoptSimplifier } from "meshoptimizer";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { BufferAttribute, type BufferGeometry } from "three/webgpu";

// Weld identical corners only. Keep discontinuities in tint, normals, UVs
// and glazing, and constrain simplification error in real metres.
export function reduced(shape: BufferGeometry, error: number, ratio = 0.01) {
  const source = mergeVertices(shape, 1e-6);
  const position = source.getAttribute("position").array;

  if (!(position instanceof Float32Array))
    throw Error("Expected float positions");
  const indices = Uint32Array.from(source.index!.array);

  const [next] = MeshoptSimplifier.simplify(
    indices,
    position,
    3,
    Math.floor((indices.length * ratio) / 3) * 3,
    error,
    ["ErrorAbsolute", "Prune"]
  );

  if (!next.length) throw Error("Empty detail mesh");
  source.setIndex(new BufferAttribute(next, 1));

  return mergeVertices(source, 1e-6);
}

/** How often a thinned ground's edges are looked at, m, and its squares' side. */
const STEP = 0.5;
const SQUARE = 4;

/** Inside a triangle's own edge by less than this share of it is on the edge. */
const EDGE = 1e-4;

/** The corners of a mesh's triangles by the squares of ground they're over. */
function squared(position: Float32Array, index: ArrayLike<number>) {
  const squares = new Map<number, number[]>();
  const cell = (v: number) => Math.floor(v / SQUARE);

  for (let k = 0; k < index.length; k += 3) {
    const [x, z] = [0, 2].map((axis) =>
      [0, 1, 2].map((i) => position[index[k + i] * 3 + axis])
    );

    for (let i = cell(Math.min(...x)); i <= cell(Math.max(...x)); i++)
      for (let j = cell(Math.min(...z)); j <= cell(Math.max(...z)); j++) {
        const key = i * 65536 + j;
        const own = squares.get(key);

        if (own) own.push(k);
        else squares.set(key, [k]);
      }
  }

  return (x: number, z: number) => squares.get(cell(x) * 65536 + cell(z)) ?? [];
}

/**
 * `reduced`, for what's laid on the ground: its error is a mean, so a long
 * triangle over a bump can end well under it, and the ground comes up through.
 * Nothing's let more than `sink` metres under where it was: the corners it would
 * be at are kept, and the rest's thinned again.
 */
export function reducedGround(
  shape: BufferGeometry,
  error: number,
  sink: number
) {
  const source = mergeVertices(shape, 1e-6);
  const position = source.getAttribute("position").array;

  if (!(position instanceof Float32Array))
    throw Error("Expected float positions");
  const index = Uint32Array.from(source.index!.array);
  const count = position.length / 3;
  const kept = new Uint8Array(count);
  const same = MeshoptSimplifier.generatePositionRemap(position, 3);
  const under = squared(position, index);

  /** How much of each corner somewhere on a triangle is. */
  const shares = (at: ArrayLike<number>, k: number, x: number, z: number) => {
    const [a, b, c] = [at[k] * 3, at[k + 1] * 3, at[k + 2] * 3];
    const [ax, az] = [position[a], position[a + 2]];
    const [ux, uz] = [position[b] - ax, position[b + 2] - az];
    const [vx, vz] = [position[c] - ax, position[c + 2] - az];
    const area = ux * vz - uz * vx;

    if (!area) return null;
    const q = ((x - ax) * vz - (z - az) * vx) / area;
    const r = (ux * (z - az) - uz * (x - ax)) / area;

    if (q < -EDGE || r < -EDGE || q + r > 1 + EDGE) return null;

    return [1 - q - r, q, r, position[a + 1], position[b + 1], position[c + 1]];
  };

  const height = ([p, q, r, a, b, c]: number[]) => p * a + q * b + r * c;
  let next: Uint32Array = index;

  for (;;) {
    [next] = MeshoptSimplifier.simplifyWithAttributes(
      index,
      position,
      3,
      new Float32Array(0),
      0,
      [],
      kept,
      Math.floor((index.length * 0.01) / 3) * 3,
      error,
      ["ErrorAbsolute", "Prune"]
    );

    const low = new Set<number>();
    const over = squared(position, next);

    // Where it was has a corner that it's now well under.
    for (let i = 0; i < count; i++) {
      if (kept[i]) continue;
      const [x, y, z] = position.subarray(i * 3, i * 3 + 3);

      for (const k of over(x, z)) {
        const on = shares(next, k, x, z);

        if (on && height(on) < y - sink) low.add(same[i]);
      }
    }

    // Or one of its own edges crosses a rise between two.
    for (let k = 0; k < next.length; k++) {
      const [a, b] = [next[k], next[k % 3 === 2 ? k - 2 : k + 1]];
      const [p, q] = [a, b].map((i) => position.subarray(i * 3, i * 3 + 3));
      const steps = Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / STEP);

      for (let i = 1; i < steps; i++) {
        const [x, y, z] = p.map((v, axis) => v + ((q[axis] - v) * i) / steps);

        for (const t of under(x, z)) {
          const on = shares(index, t, x, z);

          if (on && height(on) > y + sink)
            for (const corner of [0, 1, 2]) low.add(same[index[t + corner]]);
        }
      }
    }

    const before = kept.reduce((sum, v) => sum + v, 0);

    for (let i = 0; i < count; i++) if (low.has(same[i])) kept[i] = 1;

    if (kept.reduce((sum, v) => sum + v, 0) === before) break;
  }

  if (!next.length) throw Error("Empty detail mesh");
  source.setIndex(new BufferAttribute(next, 1));

  return mergeVertices(source, 1e-6);
}

// Crane sections are closed boxes. At distance omit the small end
// caps of thin members while retaining every tie and its width attribute.
export function steelLOD(shape: BufferGeometry) {
  const indices = shape.index!.array;
  const width = shape.getAttribute("thickness");
  const keep: number[] = [];

  for (let i = 0; i < indices.length; i += 36) {
    const start = width.getX(indices[i]) < 2 ? 12 : 0;

    for (let j = start; j < 36; j++) keep.push(indices[i + j]);
  }

  return shape.clone().setIndex(keep);
}
