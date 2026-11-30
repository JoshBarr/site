import {
  cameraPosition,
  exp,
  float,
  Fn,
  If,
  max,
  mix,
  positionWorld,
  sin,
  smoothstep,
  time,
  uniform,
  vec3,
} from "three/tsl";
import {
  cloudShadow,
  seaLevel,
  skylight,
  sunDirection,
  sunIntensity,
  sunShadow,
} from "../environment";
import { switchedOff } from "../stats";
import { seaReflectance } from "./calm";

// The sea without a copy of the frame's depth (?off=shallows for the copy,
// as it was).
// The sea read how much water was over the floor from that copy, for three
// things: how much of the floor shows through the shallows, the band of
// foam along the shore, and the line where a hull or a wall meets the
// water. The copy ends the scene's pass and starts it again, 0.9 ms of a
// city view's frame on an M1. Here each is done without it:
//
//   - the floor shades itself as seen through the water over it (below):
//     it knows how far under the tide it is, exactly, where the sea's own
//     depth map is 32 m a texel. The sea's surface then lays only its
//     mirror and glints over the shallows, and is opaque where the map has
//     it deep, as the floor there isn't drawn (SEABED_HIDDEN in
//     ../terrain/Terrain.tsx);
//   - the shore's foam is painted on the floor in its first metre of water;
//   - each ship has a soft reflection of its own (./hullMirror.ts). The
//     line where a hull meets the water goes: a collar of foam round each
//     hull was tried in its place and dropped, as it looked painted on.
//
// The sea writes its depth as it did before the copy was ever read.

/** On unless the page switched it off. */
export const SHALLOWS =
  typeof location === "undefined" || !switchedOff("shallows");

/**
 * Of the light from the floor, the share lost to each metre of water it
 * comes up through: as the sea's opacity had it from the depth copy.
 */
const CLEARING = 0.25;

/** The shore's foam, within this much water along the view, m. */
const FOAM_WITHIN = 1.2;

/** Foam's albedo: the sea's was half its irradiance. */
const FOAM = 0.5;

/**
 * Whether the water's lit with the sun's shadow map: a uniform, so the
 * branch it's read in is skipped whole when it's not (?off=watershadow, or
 * flipped in the page to measure it).
 */
const waterShadowed = uniform(
  typeof location !== "undefined" && switchedOff("watershadow") ? 0 : 1
);

/** The sun's shadow map where the water is, or 1 with waterShadowed off. */
function hillShadow() {
  return Fn(() => {
    const shade = float(1).toVar();

    If(waterShadowed.greaterThan(0.5), () => {
      // SAFETY: shadow() makes a float node; see ../environment.ts.
      shade.assign(float(sunShadow as any));
    });

    return shade;
  })();
}

/**
 * The floor's albedo, `color`, as it's seen through the water over it, if
 * any: fading out the more water there is between it and the eye, with the
 * shore's foam in its first metre. What the water itself sends back is
 * `glow`, light of its own, lit as the sea's body was: the sun and sky on a
 * level surface, with the clouds' and the hills' shadows. Not lit as the
 * floor is: a wall's shadow on the floor would be the water's too, a dark
 * line out from every breakwater, where the sea had it only where the floor
 * showed through.
 */
export function underwater(color) {
  const toEye = cameraPosition.sub(positionWorld);
  const far = toEye.length();

  // How far under the tide's still level, m.
  const under = seaLevel.sub(positionWorld.y);
  const below = max(under, 0);

  // Up through the water toward the eye. An eye under the sea, near enough
  // never, sees through a lot of it.
  const path = below.mul(far).div(max(toEye.y, far.mul(0.02)));
  const water = float(1).sub(exp(path.mul(-CLEARING)));

  const lit = hillShadow().mul(cloudShadow);

  const irradiance = sunIntensity
    .mul(3)
    .mul(max(sunDirection.y, 0))
    .mul(lit)
    .add(skylight)
    .div(Math.PI);

  let shaded: any = color.mul(float(1).sub(water));
  let glow: any = seaReflectance(below).mul(irradiance).mul(water);

  if (!switchedOff("floorfoam")) {
    // A band that swells and recedes, as the waves' heave had it at the
    // sea's surface: two slow swells across each other, 25 to 30 m long,
    // five to seven seconds apart.
    const { x, z } = positionWorld;

    const swell = sin(x.mul(0.21).add(z.mul(0.13)).sub(time.mul(1.3)))
      .add(sin(z.mul(0.19).sub(x.mul(0.11)).sub(time.mul(0.9))))
      .mul(0.35);

    const pulse = mix(0.45, 1, smoothstep(-0.3, 0.6, swell));

    const foam = float(1)
      .sub(smoothstep(0, FOAM_WITHIN, path))
      .mul(smoothstep(0, 0.02, under))
      .mul(pulse)
      .mul(0.8);

    shaded = mix(shaded, vec3(FOAM), foam);
    glow = glow.mul(float(1).sub(foam));
  }

  return { color: shaded, glow };
}
