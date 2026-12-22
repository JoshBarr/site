import { bindingsFor } from "./lighting/bindings";
import { rendererNode } from "./rendererResources";
import { Color, Vector3 } from "three/webgpu";
import {
  abs,
  dot,
  exp,
  float,
  max,
  mix,
  normalize,
  pow,
  select,
  smoothstep,
  uniform,
} from "three/tsl";
import { moonlit, skyHorizon, sunDirection, sunIntensity } from "./environment";
import { sunUnderCloud } from "./cloudLight";
import {
  hazeLobes,
  hazeRadiance,
  hazeRadianceFromUniforms,
  hazeSunFull,
  nightSky,
} from "./sky/skyModel";

// Atmospheric haze: extinction falls off exponentially with height, so the
// boundary layer over the harbour is thick and the hilltops clear above it.

/** Extinction at sea level, per metre. Set from visibility. */
export const hazeDensity = rendererNode(
  (renderer) => bindingsFor(renderer).hazeDensity
);

/** Height over which haze thins by a factor of e, in metres. */
export const hazeHeight = uniform(900);

/** Colour of the haze lit from the side; the sun adds a glow toward itself. */
const hazeTint = uniform(new Color("#4a4a4a"));

/** The haze's own grey, lit by the sky alone. */
export const hazeGrey = mix(skyHorizon, hazeTint, 0.5);

/**
 * The visibility the weather reports is the meteorological optical range:
 * where a dark object's contrast falls to 5% (ln 20 ≈ 3.0), which is what
 * the airport's sensor measures and the WMO defines it by. Koschmieder's 2%
 * (ln 50 ≈ 3.912), which the scene used before, made every reading's haze
 * 30% thicker than it was: a 9 km morning came out flat and glaring.
 * ?off=mor goes back to it.
 */
const CONTRAST = (() => {
  const off = new URLSearchParams(globalThis.location?.search ?? "")
    .get("off")
    ?.split(",")
    .includes("mor");

  return off ? Math.log(50) : Math.log(20);
})();

/** Extinction at sea level, per metre, for a reported visibility in metres. */
export function hazeDensityForVisibility(visibility: number) {
  return CONTRAST / Math.max(visibility, 200);
}

/** Optical depth of the haze along a straight path between two points. */
function hazeDepth(h0, h1, length, density) {
  // ∫ σ0·exp(-h/H) ds along the path, in closed form. k → 0 is a level path.
  const k = h1.sub(h0).div(hazeHeight);

  const ratio = select(
    abs(k).lessThan(1e-3),
    float(1).sub(k.mul(0.5)),
    float(1).sub(exp(k.negate())).div(k)
  );

  return density.mul(length).mul(ratio);
}

/**
 * How far gone the map is at world `xz`, toward the edges of the terrain's
 * root, `rootSize` m a side: 0 well inside it, 1 by its edge, where the
 * land's dissolved in the haze instead of ending.
 */
export function edgeFade(xz, rootSize: number) {
  const half = rootSize / 2;

  return smoothstep(half * 0.6, half * 0.95, max(abs(xz.x), abs(xz.y)));
}

/** Fraction of light from `to` that reaches `from` through the haze. */
export function hazeTransmittance(from, to) {
  const h0 = max(from.y, 0);
  const density = hazeDensity.mul(exp(h0.negate().div(hazeHeight)));

  return exp(
    hazeDepth(h0, max(to.y, 0), to.sub(from).length(), density).negate()
  );
}

/** For many samples along a unit ray, with the length already known. */
export function hazeAlongRay(start, rise) {
  const h0 = max(start, 0).toVar();
  const density = hazeDensity.mul(exp(h0.negate().div(hazeHeight))).toVar();

  return (length) => {
    const h1 = max(start.add(rise.mul(length)), 0);

    return exp(hazeDepth(h0, h1, length, density).negate());
  };
}

/**
 * hazeTransmittance, on the CPU: whether something at `to` can be made out
 * from `from` at all.
 */
export function hazeTransmittanceBetween(
  from: Vector3,
  to: Vector3,
  density: number
) {
  const h0 = Math.max(from.y, 0);
  const k = (Math.max(to.y, 0) - h0) / hazeHeight.value;
  const ratio = Math.abs(k) < 1e-3 ? 1 - k * 0.5 : (1 - Math.exp(-k)) / k;

  return Math.exp(
    -density * from.distanceTo(to) * Math.exp(-h0 / hazeHeight.value) * ratio
  );
}

/**
 * Around the vehicle the camera's following, out to this radius (m), fading
 * back in by twice it, there's no fog: it's what's being watched, and an
 * aircraft off the map's edge or in thick haze would be grey on grey.
 */
const clearAround = rendererNode(
  (renderer) => bindingsFor(renderer).clearAround
);

export const clearRadius = rendererNode(
  (renderer) => bindingsFor(renderer).clearRadius
);

/** 0 in the clearing around the followed vehicle, 1 beyond it. */
export function outsideClearing(position) {
  return position
    .distance(clearAround)
    .div(max(clearRadius, 0.01))
    .sub(1)
    .clamp(0, 1)
    .smoothstep(0, 1);
}

/** Henyey-Greenstein phase function. */
export function phase(cosine, g) {
  const g2 = g * g;

  return float(1 - g2).div(
    pow(float(1 + g2).sub(cosine.mul(2 * g)), 1.5).mul(4 * Math.PI)
  );
}

/**
 * Of the light toward the sun the haze scatters to the eye, how much of it
 * shows by moonlight. The eye's adapted to the dark, but not so far that the
 * haze around the moon glows like it does around the sun: at the sun's
 * share, a quarter of the night sky went grey.
 */
const MOON_HAZE = 0.25;

/** The haze's forward scattering from the sun, or moon, by `toward`'s cosine. */
export function hazeGlowToward(toward, strength: number) {
  return hazeLobes(toward, 0.7)
    .mul(sunIntensity)
    .mul(mix(1, MOON_HAZE, moonlit))
    .mul(strength);
}

/**
 * Light the haze scatters toward the viewer along `direction`: by day the
 * sky model's glow, and by night a grey and the moon's glow toward it.
 * `model` is handed the sky model's share of it, to work out where it's
 * cheapest: a table read, which the fog on every material would otherwise
 * make at every pixel.
 */
export function hazeColor(
  direction,
  model = (glow) => glow,
  radiance = hazeRadiance
) {
  const along = normalize(direction);
  const toward = dot(along, sunDirection);

  // The moon's, like the sun's, as much as gets under the cloud
  // (./cloudLight.ts).
  // Skip both scattering lobes by day and while the moon is down.
  const moon = moonlit
    .greaterThan(0)
    .and(sunIntensity.greaterThan(0))
    .select(hazeGlowToward(toward, 0.6).mul(moonlit).mul(sunUnderCloud), 0);

  return hazeGrey
    .mul(nightSky)
    .add(moon)
    .add(model(radiance(along)));
}

/**
 * The sun's share of the haze's glow along `direction` (a unit vector), or
 * the moon's by night, with nothing in its way: what a ray's haze has of it
 * goes by how much of that haze it reaches (./hazeVolume.ts, ./hazeShadow.ts).
 */
export function hazeSunlit(direction) {
  const lobe = hazeGlowToward(dot(direction, sunDirection), 0.6);
  const moon = moonlit.equal(0).select(float(0), lobe.mul(moonlit));

  return hazeSunFull(direction).add(moon);
}

/** hazeColor for the fog on every material, without a texture read. */
export const hazeColorFromUniforms = (direction) =>
  hazeColor(direction, (glow) => glow, hazeRadianceFromUniforms);
