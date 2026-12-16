import { ModelBuilder, type Vec } from "../models/builder";
import { random } from "../random";
import type { PlantSite, Species } from "./planting";

export const wetlandGrass: Species = {
  name: "Wetland grass",
  geometry: blades,
  height: 1.7,
  root: 0.2,
  radius: 1.2,
  meshPixel: 0.03,
  cardPixel: 0.24,
  meshDistance: 32,
  cut: [0.32, 0.16],
  // Filtering the normals of upright blades tips them towards the sky.
  // Compensate for the extra light and loss of shade within a clump.
  cardTone: 0.69,
  sway: 0.008,
};

function blades() {
  const clump = new ModelBuilder();

  // Curved blades, some upright in the centre and others bending out.
  for (let j = 0; j < 12; j++) {
    const angle = j * 2.4,
      dx = Math.cos(angle),
      dz = Math.sin(angle);

    const at = (r: number, y: number, w: number): Vec => [
      r * dx - w * dz,
      y,
      r * dz + w * dx,
    ];

    const reach = 0.35 + random(7 * j) * 0.79;
    const mid = 1.16 - reach * 0.56;

    const a = at(reach * 0.45, mid, -0.069),
      b = at(reach * 0.45, mid, 0.069);

    clump.use([0x858585, 0x999999, 0x676767][j % 3]);
    clump.quad([0, 0, 0], at(0.1, -0.18, -0.06), a, b, at(0.1, -0.18, 0.06));
    clump.triangle([0, 0, 0], a, b, at(reach, mid + 0.73 - reach, 0));
  }

  return clump.build();
}

export function paintGrass(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  sites: readonly PlantSite[]
) {
  // Low detail for distant views, baked into the existing paving map.
  // The dark base doubles as contact shading under the 3D plants.
  for (const [x, z, h] of sites) {
    ctx.fillStyle = "#292929ad";
    ctx.fillRect(x - 0.45, z - 0.44, 0.94, 0.82);
    ctx.fillStyle = "#88888891";
    ctx.fillRect(x - 0.36, z - 0.48, 0.54, 0.38 * h);
  }
}
