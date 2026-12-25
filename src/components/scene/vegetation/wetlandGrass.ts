import { compileLOD } from "../assets/lod";
import { ModelBuilder, type Vec } from "../models/builder";
import { random } from "../random";
import type { PlantSite, Species } from "./planting";

export const wetlandGrass: Species = {
  name: "Wetland grass",
  geometry: blades,
  height: 1.7,
  root: 0.2,
  radius: 1.2,
  lod: compileLOD([
    { kind: "mesh", id: "mesh", maxMetresPerPixel: 0.03, maxDistance: 32 },
    { kind: "impostor", id: "card", maxMetresPerPixel: 0.24 },
    { kind: "cull", id: "hidden" },
  ]),
  cut: [0.3, 0.16],
  thinBlades: true,
  crisp: true,
  cardTone: 1,
  lightest: 0.25,
  sway: 0.008,
};

function blades() {
  const clump = new ModelBuilder();

  // A spiral of upright inner blades and longer arching outer ones. The
  // bend and the twist vary separately so adjacent tips don't form a ring.
  for (let j = 0; j < 12; j++) {
    const angle = j * 2.4,
      dx = Math.cos(angle),
      dz = Math.sin(angle);

    const at = (r: number, y: number, w: number): Vec => [
      r * dx - w * dz,
      y,
      r * dz + w * dx,
    ];

    const reach = 0.18 + (j + random(7 * j)) * 0.08;
    const mid = 1.02 - 0.39 * reach;
    const tip = mid + 0.7 - reach + (random(7 * j + 1) - 0.5) * 0.24;
    const twist = (random(7 * j + 2) - 0.5) * 0.35;

    const a = at(reach * 0.5, mid, -0.059),
      b = at(reach * 0.5, mid, 0.059);

    clump.use([0x6c6c6c, 0x858585, 0x585858][j % 3]);
    clump.quad([0, 0, 0], at(0.08, -0.18, -0.07), a, b, at(0.08, -0.18, 0.07));
    clump.triangle([0, 0, 0], a, b, at(reach, tip, twist));
  }

  const mesh = clump.build();
  const { position, normal, color } = mesh.attributes;

  // The clump intercepts light as a whole. Bend its normals out from the
  // centre and up towards the tips. Shared corners on a blade get the same
  // direction even at the fold. The bake reads these exact normals.
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const up = 0.35 + 0.6 * y;
    const length = Math.hypot(x, up, z);
    normal.setXYZ(i, x / length, up / length, z / length);

    // The buried ends and tightly packed centre see less light.
    const exposed = Math.min(1, Math.hypot(x, y + wetlandGrass.root, z) / 1.3);
    const shade = color.getX(i) * (0.32 + 0.68 * exposed);
    color.setXYZ(i, shade, shade, shade);
  }

  return mesh;
}

export function paintGrass(
  ctx: Pick<CanvasRenderingContext2D, "fillRect"> & { fillStyle: unknown },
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
