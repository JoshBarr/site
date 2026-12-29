import { edgeShader } from "./edgeProfile";
import { spill } from "../air/localLights";
import { AO, skySeenAt } from "../ao";
import { MeshStandardNodeMaterial, DoubleSide, type Node } from "three/webgpu";
import {
  abs,
  attribute,
  float,
  fract,
  fwidth,
  max,
  mix,
  select,
  smoothstep,
  step,
  vec3,
  positionWorld,
} from "three/tsl";
import { compileLOD } from "../assets/lod";
import { laneLines } from "./markings";
import {
  LANE_M,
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

/** How far each wheel track is from its lane's middle, m. */
const TRACK = 0.8;

/**
 * Kerbs, paths, verges and islands, or with `lanes` the council's seal: where
 * each point of it is in its road's lanes, if it's in one's.
 */
export function streetFinish(lanes = false, edge?: "profile" | "paint") {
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

  // Asphalt stores its distance from the street's middle in place of the
  // expansion joint coordinate.
  const seal = float(1).sub(smoothstep(-1, 0, finish.z));
  const lane = lanes ? attribute<"vec4">("lane", "vec4") : null;
  let fromLane: Node<"float"> = abs(s).sub(LANE_M / 2);
  let tracked: Node<"float"> = seal;

  if (lane) {
    const painted = lane.z.greaterThan(0.5);
    const inside = step(0, lane.x).mul(step(lane.x, lane.z));

    fromLane = select(painted, fract(lane.x).sub(0.5).mul(LANE_M), fromLane);
    tracked = select(painted, inside, finish.z.negate().sub(1).clamp(0, 1));
  }

  const wear = float(1)
    .sub(smoothstep(0.08, 0.51, abs(abs(fromLane).sub(TRACK))))
    .mul(tracked)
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
        float(1)
          .sub(line.mul(0.38))
          .add(grain.mul(0.19))
          .add(patch.mul(0.095))
          .sub(wear.mul(0.085))
      )
      .mul(soaked)
  );

  if (lane)
    material.colorNode = mix(
      material.colorNode,
      vec3(0.65),
      laneLines(lane).mul(paintLeft(patch, grain))
    );

  return material;
}
