import { edgeShader } from "./edgeProfile";
import { spill } from "../air/localLights";
import { AO, skySeenAt } from "../ao";
import { MeshStandardNodeMaterial, DoubleSide } from "three/webgpu";
import {
  abs,
  attribute,
  float,
  fract,
  fwidth,
  max,
  mix,
  smoothstep,
  vec3,
  positionWorld,
} from "three/tsl";
import { compileLOD } from "../assets/lod";
import {
  facing,
  grainAt,
  levelled,
  mirrorsSky,
  paintLeft,
  patchAt,
  wetness,
  wetted,
} from "./seal";

export const streetEdgeLOD = compileLOD([
  { id: "kerb", kind: "mesh", maxMetresPerPixel: 0.12, maxDistance: 120 },
  { id: "flat", kind: "mesh" },
]);

export function streetFinish(centreLines = false, edge?: "profile" | "paint") {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.95,
    side: DoubleSide,
  });

  const profile = edge === "profile" ? edgeShader() : null;

  if (profile) material.positionNode = profile.position;
  material.flatShading = !!edge;
  const finish = profile?.finish ?? attribute<"vec3">("finish", "vec3");
  const s = finish.y;
  const spacing = mix(1, 1.6, smoothstep(1, 2, finish.z));
  const d = abs(fract(s.div(spacing).add(0.5)).sub(0.5)).mul(spacing);
  const blur = max(0.003, fwidth(s));

  const line = float(1)
    .sub(smoothstep(0, blur.add(0.012), d))
    .mul(smoothstep(0.5, 1, finish.z))
    .mul(float(0.013).div(blur).min(1));

  const grain = grainAt(positionWorld.xz);
  const patch = patchAt(positionWorld.xz);

  // Asphalt stores lateral distance in place of the expansion joint
  // coordinate.
  const track = abs(abs(abs(s).sub(1.7)).sub(0.8));
  const seal = float(1).sub(smoothstep(-1, 0, finish.z));

  const wear = float(1)
    .sub(smoothstep(0.08, 0.51, track))
    .mul(seal)
    .mul(float(1).sub(smoothstep(0.12, 0.5, blur)));

  // Water stands in the ruts and where the seal's sunk. Kerbs, paths and
  // verges only get a film, and less of a shine for it.
  const wet = wetness().mul(mix(0.6, 1, seal));

  const { tone: soaked, roughness } = wetted(
    wet,
    smoothstep(-0.1, 0.5, wear.mul(0.3).sub(patch.mul(0.9))).mul(seal),
    float(0.95).sub(wear.mul(0.1))
  );

  material.roughnessNode = roughness;
  material.normalNode = levelled(wet, roughness.mul(seal), !!edge);
  material.contextNode = mirrorsSky();

  if (AO) material.aoNode = skySeenAt(positionWorld);

  material.emissiveNode = spill(undefined, wet, facing(wet, !!edge));
  material.colorNode = vec3(
    finish.x
      .mul(
        (centreLines ? float(1) : float(1).sub(line.mul(0.38)))
          .add(grain.mul(0.19))
          .add(patch.mul(0.095))
          .sub(wear.mul(0.085))
      )
      .mul(soaked)
  );

  if (centreLines) {
    const paint = attribute<"float">("paint", "float");

    const centre = float(1)
      .sub(smoothstep(0.045, blur.add(0.065), abs(s)))
      .mul(float(0.105).div(blur).min(1))
      .mul(paint)
      .mul(paintLeft(patch, grain));

    material.colorNode = mix(material.colorNode, vec3(0.65), centre);
  }

  return material;
}
