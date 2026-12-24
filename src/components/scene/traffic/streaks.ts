import {
  AdditiveBlending,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
  type Node,
  PlaneGeometry,
} from "three/webgpu";
import {
  atan,
  cameraPosition,
  exp,
  float,
  max,
  min,
  mx_noise_float,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  tan,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { rainRate } from "../clouds/rainField";
import { pixelAngle } from "../landmarks/common";
import { switchedOff } from "../stats";
import { WETTING } from "./seal";

// The lights of vehicles in a wet road: under each lamp a long smear toward
// whoever's looking. The scene can't mirror itself in its roads, so each is a
// quad laid on the road where a lamp's reflection falls, one draw for all.
//
// Wet seal is a mirror broken up by its chips. A facet tipped by `t` throws
// the light on to the eye from where the lamp's angle over the road is the
// eye's plus 2t, so a lamp `h` up smears from h / tan(e + 2t) out from its
// foot to h / tan(e - 2t): long and thin seen from low down, a spot from
// above, and barely wider than the lamp.
//
//   ?off=streaks none

/** How far the facets tip, radians: a Gaussian's width. */
const TIP = 0.085;

/** The quad covers this many of them. */
const SPREAD = 2;

/** The eye's taken to be at least this far over the road, radians. */
const LOWEST = 0.03;

/** The longest a smear gets, m. */
const LONGEST = 18;

/** Off the road, m, and gone by this far away, m. */
const LIFT = 0.03;
const GONE = [900, 1800];

/** Far off, a lamp's drawn bigger than life, and its smear hangs as low, px. */
const PIXELS = 3;

/** How bright, of the lamp: what wet stone mirrors face on, and in all. */
const FACE_ON = 0.04;
const STRENGTH = 5;

/** How much of it the water's unevenness takes out in places. */
const BREAKUP = 0.5;

export interface LampInRoad {
  /** On the road under the lamp, world. */
  foot: Node<"vec3">;
  /** The lamp's height over it, m. */
  height: Node<"float">;
  /** The vehicle's bearing (sine, cosine) and the road's rise along it. */
  bearing: Node<"vec2">;
  slope: Node<"float">;
  /** The lamp's light toward the eye. */
  light: Node<"vec3">;
  /** Whether the rain gets to it: 1, or 0 in a tunnel. */
  open: Node<"float">;
}

export function createStreaks(lamp: LampInRoad) {
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    // Over the road, which is itself pulled over the ground.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
  });

  material.fog = false;

  const toEye = cameraPosition.sub(lamp.foot);
  const distance = toEye.length();
  const out = toEye.xz.length().max(0.1);
  const toward = toEye.xz.div(out);
  const rise = toward.dot(lamp.bearing).mul(lamp.slope);
  const elevation = atan(toEye.y.sub(rise.mul(out)).div(out)).max(LOWEST);

  const height = max(lamp.height, distance.mul(pixelAngle).mul(PIXELS));

  const reach = 2 * TIP * SPREAD;
  const near = height.div(tan(min(elevation.add(reach), 1.5)));

  const far = min(
    height.div(tan(max(elevation.sub(reach), LOWEST))),
    min(near.add(LONGEST), out.mul(0.8))
  );

  // Facets tipped sideways move it across by about this, whatever the angle.
  const width = max(height.mul(2 * TIP), distance.mul(pixelAngle).mul(1.2));

  const along = near.add(
    max(far.sub(near), 0).mul(positionGeometry.y.add(0.5))
  );

  const across = positionGeometry.x.mul(2 * SPREAD).mul(width);

  const flat = toward
    .mul(along)
    .add(vec2(toward.y, toward.x.negate()).mul(across));

  material.positionNode = lamp.foot.add(
    vec3(flat.x, rise.mul(along).add(LIFT), flat.y)
  );

  // The lamp's angle over the road here, and how far a facet must tip to
  // show it, over TIP: across and along.
  const angle = atan(varying(height).div(varying(along).max(0.01))).toVar();
  const seen = varying(elevation);

  const tip = vec2(
    positionGeometry.x.mul(2 * SPREAD),
    angle.sub(seen).div(2 * TIP)
  );

  // Its light thins out with the square of how far it's come, and a road seen
  // at a slant crowds more of it into view.
  const reached = sin(angle).pow(2).div(sin(seen));

  // Broken up by the water standing deeper in some places than others.
  const broken = mx_noise_float(positionWorld.xz.mul(1.3))
    .mul(BREAKUP)
    .add(1 - BREAKUP / 2);

  const mirrored = float(FACE_ON).add(
    sin(elevation)
      .oneMinus()
      .pow(5)
      .mul(1 - FACE_ON)
  );

  const wet = smoothstep(WETTING[0], WETTING[1], rainRate(lamp.foot.xz));

  const arriving = varying(
    lamp.light
      .mul(mirrored.mul(STRENGTH))
      .mul(wet.mul(lamp.open))
      .mul(smoothstep(GONE[0], GONE[1], distance).oneMinus())
  );

  material.colorNode = arriving
    .mul(exp(tip.dot(tip).negate()))
    .mul(reached)
    .mul(broken);

  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;

  return mesh;
}

/** Whether they're drawn at all. */
export const STREAKS =
  typeof location === "undefined" ||
  !(switchedOff("streaks") || switchedOff("wetroads"));
