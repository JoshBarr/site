import { BufferAttribute } from "three/webgpu";
import { icosphere } from "./icosphere";

// One tree, shaped per instance in the vertex shader (see material.ts): a
// crown of lobes, each an icosahedron, so it reads as clumps of foliage
// rather than one dome, and a trunk. Each vertex carries where it sits on
// its lobe or the trunk, not a position. Near trees get more lobes, each
// subdivided once; far ones fewer and plainer.

/** Lobes per crown, near and far. Lobe 0 is the top one. */
export const LOBES = { near: 5, far: 3 };
const LOBE_SUBDIVISIONS = { near: 1, far: 0 };
const LOBE_TRUNK_SIDES = { near: 5, far: 3 };

/**
 * "lobe" attribute: for the crown, a unit direction from the lobe's centre
 * and the lobe's number; for the trunk, (cos, t, sin) around and up it, and
 * -1.
 */
/** Unit octahedron: 6 vertices, 8 faces, for lobes a few pixels across. */
function octahedron() {
  const points = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];

  const faces = [
    [0, 2, 4],
    [4, 2, 1],
    [1, 2, 5],
    [5, 2, 0],
    [4, 3, 0],
    [1, 3, 4],
    [5, 3, 1],
    [0, 3, 5],
  ];

  return { points, faces };
}

type Shape = { points: number[][]; faces: number[][] };

/**
 * The top of a lobe as it's drawn close up: the faces round its highest
 * point, that point first in each, and the lobe's points, which a tree's
 * first lobe has under the same numbers.
 */
export function topOfLobe() {
  const { points, faces } = icosphere(LOBE_SUBDIVISIONS.near);

  const top = points.reduce(
    (best, p, i) => (p[1] > points[best][1] ? i : best),
    0
  );

  return {
    points,
    faces: faces
      .filter((face) => face.includes(top))
      .map((face) => {
        const at = face.indexOf(top);

        return [face[at], face[(at + 1) % 3], face[(at + 2) % 3]];
      }),
  };
}

/**
 * One tree's vertices and faces, appended: `lobes` copies of `shape`, then
 * a trunk of `sides`. Returns its range in the index.
 */
function appendTree(
  lobe: number[],
  index: number[],
  shape: Shape,
  lobes: number,
  sides: number
) {
  const start = index.length;

  for (let k = 0; k < lobes; k++) {
    const first = lobe.length / 4;

    for (const [x, y, z] of shape.points) lobe.push(x, y, z, k);

    // The shapes' faces wind counter-clockwise seen from outside.
    for (const [a, b, c] of shape.faces) {
      index.push(first + a, first + b, first + c);
    }
  }

  const first = lobe.length / 4;

  for (let s = 0; s < sides; s++) {
    const angle = (s / sides) * Math.PI * 2;
    lobe.push(Math.cos(angle), 0, Math.sin(angle), -1);
    lobe.push(Math.cos(angle), 1, Math.sin(angle), -1);
  }

  for (let s = 0; s < sides; s++) {
    const n = (s + 1) % sides;

    const [b0, h0, b1, h1] = [2 * s, 2 * s + 1, 2 * n, 2 * n + 1].map(
      (i) => first + i
    );

    index.push(b0, h0, b1);
    index.push(b1, h0, h1);
  }

  return { start, count: index.length - start };
}

/**
 * Near: one tree. Far: two in the same buffers, drawn by index range
 * (`FAR_RANGES`): icosahedron lobes, and octahedron lobes for trees far
 * enough off that a lobe is a few pixels. Only the range drawn is shaded.
 */
function createLobedArrays(detail: "near" | "far") {
  const lobe: number[] = [];
  const index: number[] = [];
  const sides = LOBE_TRUNK_SIDES[detail];
  const lobes = LOBES[detail];

  const ranges = [
    appendTree(lobe, index, icosphere(LOBE_SUBDIVISIONS[detail]), lobes, sides),
  ];

  if (detail === "far") {
    ranges.push(appendTree(lobe, index, octahedron(), lobes, sides));
  }

  return {
    lobe: new Float32Array(lobe),
    index: new Uint16Array(index),
    ranges,
  };
}

const lobedArrays = {
  near: createLobedArrays("near"),
  far: createLobedArrays("far"),
};

/** Index ranges of the far trees' two shapes: [icosahedra, octahedra]. */
export const FAR_RANGES = lobedArrays.far.ranges;

/**
 * Fresh attributes over a tree's shared arrays. Each geometry gets its own,
 * since disposing a geometry frees the GPU buffers of every attribute on it.
 */
export function treeAttributes(detail: "near" | "far") {
  const arrays = lobedArrays[detail];

  return {
    lobe: new BufferAttribute(arrays.lobe, 4),
    index: new BufferAttribute(arrays.index, 1),
  };
}

/** Sides of the impostor's outline. */
const IMPOSTOR_SIDES = 8;

// EXPLORATION (?treeimp): a far tree as one flat outline turned to the
// camera (material.ts), each vertex (cos, sin) round it.
const impostorArrays = (() => {
  const lobe: number[] = [];
  const index: number[] = [];

  for (let s = 0; s < IMPOSTOR_SIDES; s++) {
    const angle = ((s + 0.5) / IMPOSTOR_SIDES) * Math.PI * 2;
    lobe.push(Math.cos(angle), Math.sin(angle), 0, 0);
  }

  for (let s = 1; s < IMPOSTOR_SIDES - 1; s++) index.push(0, s, s + 1);

  return { lobe: new Float32Array(lobe), index: new Uint16Array(index) };
})();

/** Fresh attributes over the impostor's shared arrays, one set per geometry. */
export function impostorAttributes() {
  return {
    lobe: new BufferAttribute(impostorArrays.lobe, 4),
    index: new BufferAttribute(impostorArrays.index, 1),
  };
}

// Shrubs: a few lobes and no trunk, icosahedra close by and octahedra past
// that, in one geometry (`SHRUB_RANGES`) as the far trees.

/** Lobes per shrub. Lobe 0 is the middle one. */
export const SHRUB_LOBES = 3;

const shrubArrays = (() => {
  const lobe: number[] = [];
  const index: number[] = [];

  const ranges = [
    appendTree(lobe, index, icosphere(0), SHRUB_LOBES, 0),
    appendTree(lobe, index, octahedron(), SHRUB_LOBES, 0),
  ];

  return {
    lobe: new Float32Array(lobe),
    index: new Uint16Array(index),
    ranges,
  };
})();

/** Index ranges of the shrubs' two shapes: [icosahedra, octahedra]. */
export const SHRUB_RANGES = shrubArrays.ranges;

/** Fresh attributes over the shrubs' shared arrays, one set per geometry. */
export function shrubAttributes() {
  return {
    lobe: new BufferAttribute(shrubArrays.lobe, 4),
    index: new BufferAttribute(shrubArrays.index, 1),
  };
}
