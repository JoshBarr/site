import { DoubleSide, MeshStandardNodeMaterial } from "three/webgpu";
import {
  abs,
  attribute,
  clamp,
  fract,
  fwidth,
  min,
  mix,
  select,
  smoothstep,
  vec3,
} from "three/tsl";
import { HALF_GAUGE, RAIL_HEAD, RAIL_WIDTH } from "./geometry";

export function createTrackMaterial() {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.9,
    side: DoubleSide,
  });

  const track = attribute<"vec4">("track", "vec4");
  const across = track.x;
  const along = track.y;
  const base = track.w;

  // Fraction of a pixel covered by a stripe, even below one pixel wide.
  const dx = fwidth(across).max(1e-5);

  const stripe = (distance: typeof across, width: number) =>
    clamp(
      dx.add(width).mul(0.5).sub(distance).div(dx),
      0,
      min(dx.reciprocal().mul(width), 1)
    );

  // Sleeper ends 1.05 m either side. As the gaps foreshorten, blend
  // towards the average coverage before the repeat starts to alias.
  const dy = fwidth(along).max(1e-5);
  const phase = fract(along).sub(0.5);
  const fade = smoothstep(0.3, 0.9, dy);

  const sleeper = (offset: number, width: number) =>
    mix(
      clamp(
        dy
          .add(width)
          .mul(0.5)
          .sub(abs(phase.sub(offset)))
          .div(dy),
        0,
        1
      ),
      width,
      fade
    );

  const ends = stripe(abs(across), 2.1);
  const wood = sleeper(0, 0.36);
  const shadow = sleeper(0.025, 0.45).sub(wood);
  const bed = base.sub(ends.mul(wood.mul(0.14).add(shadow.mul(0.18))));

  // Dark fastening plates and rail feet under the bright running surfaces.
  // Where the mesh has raised railheads, keep only their bases on the bed.
  const rail = abs(abs(across).sub(HALF_GAUGE));
  const plates = stripe(rail, 0.32).mul(wood);
  const foot = stripe(rail, 0.16);
  const steel = mix(mix(bed, 0.038, plates), 0.023, foot);
  const head = stripe(rail, RAIL_WIDTH).mul(RAIL_HEAD.r - 0.023);
  const surface = select(track.z.greaterThan(1.5), steel.add(head), steel);

  material.colorNode = vec3(select(track.z.greaterThan(0.5), surface, base));

  return material;
}
