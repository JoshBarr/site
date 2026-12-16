import { BufferAttribute, InstancedBufferGeometry } from "three/webgpu";

// One indexed buffer for the camera. Each indirect draw picks a range.
// Shadows and non-pooled meshes keep the original quad.
export const QUAD = { first: 0, count: 6 };
export const HEX = { first: 6, count: 12 };
export const TRIANGLE = { first: 18, count: 3 };

// Half widths in camera card space. Check the fit with
// npx jiti scripts/trees/occupancy.ts after changing the atlas.
export const stem = 0.32;
export const shoulder = -0.55;
export const crown = 0.94;
export const tip = -2.7;
export const spread = 1.55;

export const corners = new Float32Array(
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [-stem, -1],
    [stem, -1],
    [crown, shoulder],
    [-crown, shoulder],
    [crown, 1],
    [-crown, 1],
    [0, tip],
    [spread, 1],
    [-spread, 1],
  ].flat()
);

export const indices = new Uint16Array([
  // Quad
  0, 1, 2, 0, 2, 3,
  // Hexagon
  4, 5, 6, 4, 6, 7, 7, 6, 8, 7, 8, 9,
  // Triangle
  10, 11, 12,
]);

// Estimated pixel height of the tallest tree at the near edge of the tile.
// Distance thinning can widen crowns but never increases their height.
export function cardRange(pixels: number, hex: boolean, triangle: boolean) {
  if (pixels < 18) return triangle ? TRIANGLE : QUAD;

  return hex ? HEX : QUAD;
}

/**
 * The baked order favours wide crowns. Once a pixel at the near edge
 * of the tile covers more than a metre, thin the shadow prefix by area.
 * Low sunlight stretches the shadows, so retain them longer.
 */
export function shadowCards(
  total: number,
  drawn: number,
  distance: number,
  focal: number,
  sunY: number
) {
  const reach = focal / Math.max(0.5, sunY);

  if (distance <= reach) return drawn;

  return Math.min(drawn, Math.ceil(total * (reach / distance) ** 2));
}

export function cardGeometry(experimental = false) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute(
    "corner",
    new BufferAttribute(experimental ? corners : corners.subarray(0, 8), 2)
  );
  geometry.setIndex(
    new BufferAttribute(
      experimental ? indices : indices.subarray(0, QUAD.count),
      1
    )
  );

  return geometry;
}
