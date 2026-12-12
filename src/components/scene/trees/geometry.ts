import { BufferAttribute } from "three/webgpu";
import { icosphere } from "./icosphere";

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

/** Append one shrub and return the range of indices for this detail level. */
function appendShrub(lobe: number[], index: number[], shape: Shape) {
  const start = index.length;

  for (let k = 0; k < SHRUB_LOBES; k++) {
    const first = lobe.length / 4;

    for (const [x, y, z] of shape.points) lobe.push(x, y, z, k);

    // The shapes' faces wind counter-clockwise seen from outside.
    for (const [a, b, c] of shape.faces) {
      index.push(first + a, first + b, first + c);
    }
  }

  return { start, count: index.length - start };
}

/** Lobes per shrub. Lobe 0 is the middle one. */
export const SHRUB_LOBES = 3;

const shrubArrays = (() => {
  const lobe: number[] = [];
  const index: number[] = [];

  const ranges = [
    appendShrub(lobe, index, icosphere(0)),
    appendShrub(lobe, index, octahedron()),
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
