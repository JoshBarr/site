import { ROOF_NORMAL } from "./seed";

// Which way each plane of a roof faces, for its light and the run of its
// iron. A plane is several triangles, and to a few centimetres they don't
// quite agree: worked out for each, as the shader otherwise does, the ribs
// turn along the joins. Run in the tile's worker: nothing here imports three.

/** As steep as this a face is a wall, |normal.y|. */
const STEEP = 0.3;

/**
 * Writes each roof plane's normal over its corners' two heights (EXTRA_SIZE
 * words, see decode.ts), which only walls use. A plane is what shares
 * corners; where any of it is a wall it keeps its heights, and the shader
 * goes by each triangle.
 */
export function markRoofPlanes(
  position: Float32Array,
  extra: Uint16Array,
  index: ArrayLike<number>,
  stride: number
) {
  const count = position.length / 3;
  const parent = new Uint32Array(count);

  for (let v = 0; v < count; v++) parent[v] = v;

  const root = (v: number) => {
    while (parent[v] !== v) v = parent[v] = parent[parent[v]];

    return v;
  };

  for (let i = 0; i < index.length; i += 3) {
    const a = root(index[i]);
    parent[root(index[i + 1])] = a;
    parent[root(index[i + 2])] = a;
  }

  const normals = new Float32Array(count * 3);
  // 1 once it has a triangle, 2 if there's a wall or a sharp fold in it.
  const kinds = new Uint8Array(count);

  const normalOf = (i: number) => {
    const a = index[i] * 3;
    const b = index[i + 1] * 3;
    const c = index[i + 2] * 3;
    const ux = position[b] - position[a];
    const uy = position[b + 1] - position[a + 1];
    const uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a];
    const vy = position[c + 1] - position[a + 1];
    const vz = position[c + 2] - position[a + 2];

    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };

  for (let i = 0; i < index.length; i += 3) {
    const [x, y, z] = normalOf(i);
    const r = root(index[i]);
    const size = Math.hypot(x, y, z);

    // One a few centimetres wide says nothing of the plane it's in.
    if (size < 0.02) continue;
    kinds[r] = Math.max(kinds[r], y > STEEP * size ? 1 : 2);
    normals[3 * r] += x;
    normals[3 * r + 1] += y;
    normals[3 * r + 2] += z;
  }

  for (let i = 0; i < index.length; i += 3) {
    const r = root(index[i]);

    if (kinds[r] !== 1) continue;
    const [x, y, z] = normalOf(i);
    const size = Math.hypot(x, y, z);

    const whole = Math.hypot(
      normals[3 * r],
      normals[3 * r + 1],
      normals[3 * r + 2]
    );

    const along =
      x * normals[3 * r] + y * normals[3 * r + 1] + z * normals[3 * r + 2];

    // The coarser levels share corners across a ridge.
    if (size >= 0.02 && along < ROOF_NORMAL.flat * size * whole) kinds[r] = 2;
  }

  const { from, steps } = ROOF_NORMAL;

  for (let v = 0; v < count; v++) {
    const r = root(v);

    if (kinds[r] !== 1) continue;

    const whole = Math.hypot(
      normals[3 * r],
      normals[3 * r + 1],
      normals[3 * r + 2]
    );

    extra[v * stride] = Math.round((normals[3 * r] / whole / 2 + 0.5) * 65535);
    extra[v * stride + 2] =
      from + Math.round((normals[3 * r + 2] / whole / 2 + 0.5) * steps);
  }
}
