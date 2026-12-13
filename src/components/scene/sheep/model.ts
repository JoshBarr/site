import {
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  Vector3,
  Vector2,
  type BufferGeometry,
} from "three/webgpu";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";

// Sample by position so shared edges and the leg seam get matching curls.
function wool(x: number, y: number, z: number) {
  const twist = 2 * Math.sin(17 * y + 12 * z);

  return (
    0.018 *
      Math.sin(32 * x + twist) *
      Math.cos(29 * y - 11 * z) *
      Math.sin(34 * z + 8 * x) +
    0.009 *
      Math.sin(63 * x - 31 * z + twist) *
      Math.cos(59 * y + 23 * z + Math.cos(24 * x))
  );
}

function grey(g: BufferGeometry, value: number) {
  const shade = new Color().setRGB(value, value, value, "srgb").r;

  const colors = new Float32BufferAttribute(
    new Float32Array(g.attributes.position.count * 3).fill(shade),
    3
  );

  return g.setAttribute("color", colors);
}

function part(
  shade: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  tilt = 0,
  droop = 0,
  woolly = false
) {
  const g = new IcosahedronGeometry(1, woolly ? 3 : 1)
    .scale(w, h, d)
    .rotateZ(tilt)
    .rotateX(droop)
    .translate(x, y, z);

  g.deleteAttribute("uv");

  if (woolly) {
    const p = new Vector3();
    const positions = g.attributes.position;

    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i);
      const tuft = wool(2 * p.x, 2 * p.y, 2 * p.z);
      positions.setY(i, p.y + tuft * 0.6);
    }

    // Rebuild smooth normals across the crown.
    const crown = mergeVertices(g);
    crown.computeVertexNormals();

    return grey(crown.toNonIndexed(), shade);
  }

  return grey(g, shade);
}

// Work in metres so the curls stay round across the longer back. Weld
// the UV seam before recalculating normals across the displaced surface.
export function fleeceGeometry(detail: boolean) {
  const sphere = new IcosahedronGeometry(1, detail ? 12 : 2);
  sphere.deleteAttribute("uv");
  const g = mergeVertices(sphere);
  const positions = g.attributes.position;
  const p = new Vector3();

  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(positions, i);
    // A broad barrel with a shallow saddle between the shoulders and rump.
    const fullness = 1 + 0.43 * p.x * p.x;
    const x = 0.56 * p.x;
    const y = 0.326 * p.y * fullness + 0.045 * p.x * p.x;
    const z = 0.318 * p.z * fullness;

    const tuft = detail ? wool(x, y, z) : 0;

    positions.setXYZ(i, x + tuft * p.x, y + tuft * p.y, z + tuft * p.z);
  }

  g.computeVertexNormals();

  return g;
}

// The neck pivots at the shoulder. A raised poll and a downward sloping
// nose keep the head distinct from the line of the back while walking.
export function headGeometry() {
  return mergeGeometries([
    part(0.89, 0.135, 0.005, 0, 0.27, 0.208, 0.195),
    part(0.84, 0.33, 0.016, 0, 0.165, 0.15, 0.135),
    part(0.91, 0.285, 0.102, 0, 0.163, 0.097, 0.137, 0, 0, true),
    part(0.81, 0.446, -0.054, 0, 0.18, 0.101, 0.096, -0.62),
    part(0.69, 0.548, -0.129, 0, 0.077, 0.068, 0.077, -0.55),
    ...[-1, 1].flatMap((side) => [
      part(
        0.76,
        0.29,
        0.052,
        0.197 * side,
        0.064,
        0.036,
        0.147,
        -0.12,
        0.29 * side
      ),
      part(0.13, 0.423, 0.036, 0.109 * side, 0.022, 0.017, 0.016),
      part(0.26, 0.606, -0.137, 0.038 * side, 0.014, 0.015, 0.012),
    ]),
  ]);
}

export function legGeometry() {
  // Wool down to the knee, a narrow shank, then a dark flared hoof.
  const profile = [
    [0, -0.52],
    [0.046, -0.52],
    [0.039, -0.451],
    [0.029, -0.42],
    [0.033, -0.31],
    [0.045, -0.27],
    [0.093, -0.237],
    [0.126, -0.16],
    [0.143, -0.05],
    [0.125, 0.05],
    [0, 0.115],
  ];

  const g = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    9
  );

  const positions = g.attributes.position;

  const colors = new Float32BufferAttribute(
    new Float32Array(positions.count * 3),
    3
  );

  g.setAttribute("color", colors);

  for (let i = 0; i < colors.count; i++) {
    const y = positions.getY(i);

    if (y > -0.26) {
      const x = positions.getX(i),
        z = positions.getZ(i);

      const r = 1 + (0.55 * wool(x * 2, y * 2, z * 2)) / 0.14;
      positions.setXYZ(i, x * r, y, z * r);
    }

    const shade = y < -0.45 ? 0.062 : y < -0.26 ? 0.38 : 0.76;
    colors.setXYZ(i, shade, shade, shade);
  }

  return g;
}
