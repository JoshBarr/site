import { BufferAttribute, InstancedBufferGeometry } from "three/webgpu";

export const QUAD = { first: 0, count: 6 };
export const corners = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]);
export const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);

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

export function cardGeometry() {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("corner", new BufferAttribute(corners, 2));
  geometry.setIndex(new BufferAttribute(indices, 1));

  return geometry;
}
