import type { MeshStandardNodeMaterial, Node } from "three/webgpu";
import {
  Fn,
  If,
  abs,
  cameraViewMatrix,
  cameraWorldMatrix,
  cubeTexture,
  float,
  floor,
  fract,
  hash,
  max,
  mix,
  normalViewGeometry,
  normalWorldGeometry,
  positionViewDirection,
  select,
  sin,
  smoothstep,
  vec2,
  vec3,
} from "three/tsl";
import { lightWithSheen } from "../lighting/matte";
import { rendererNode } from "../rendererResources";
import { switchedOff } from "../stats";
import { SKY_RANGE, vehicleSkyFor } from "../traffic/vehicleSky";
import { joint } from "./finishes";
import { CLADDING, TRIM_ROWS } from "./seed";
import { windowLights } from "./wall";

// Roofs of corrugated and ribbed steel: the shape of a sheet up close, and
// what its slopes do to the light from too far off to see them. Sizes are in
// metres.

type Scalar = Node<"float">;

/** ?off=iron for roofs as matt as the walls. */
export const ironShines = () => !switchedOff("iron");

/** Corrugate: 76 mm from crest to crest and 17 deep, ten to a sheet. */
const FLUTE = 0.0762;
const FLUTE_STEEP = (Math.PI * 0.017) / FLUTE;

/** Every flute, and a raised lap where sheets meet. */
export const SHEET = 10 * FLUTE;
const LAP = 0.06;

/** Ribbed sheet, as on sheds: flat pans between ribs, 190 mm apart. */
const RIB = 0.19;
const RIB_FOOT = 0.045;
const RIB_TOP = 0.014;
const RIB_STEEP = 0.8;

/**
 * How widely their slopes throw the light across the sheet, as what they add
 * to a highlight's roughness squared: twice the mean square of the slope,
 * and half that for ribs, whose pans between are flat.
 */
const FLUTE_SPREAD = FLUTE_STEEP ** 2;
const RIB_SPREAD = (RIB_STEEP ** 2 * 2 * (RIB_FOOT - RIB_TOP)) / RIB;

/** What paint throws straight back, face on. */
const PAINT = 0.045;

/** Roughness of paint, fresh to chalky, and of zinc, new to dull. */
const PAINT_ROUGH = [0.34, 0.62];
const ZINC_ROUGH = [0.32, 0.5];

/** The share of the paler roofs that are bare zinc, and how pale, 0..1. */
const BARE = 0.38;
const BARE_TONE = [0.4, 0.5];

/** How much of a bare roof's grey is the metal's own reflection. */
const METAL = 0.65;
const METAL_GAIN = 1.45;

/** Blurred as a roof this rough has it: the sky map's mipmap. */
const SKY_BLUR = 3;

/** Sheds have ribs, as do some houses. Takes the face's finish, 0..3. */
export const isRibbed = (seed: Scalar, windowless: Scalar, kind: Scalar) =>
  windowless
    .greaterThan(0.5)
    .or(kind.equal(CLADDING.panels))
    .or(hash(seed.add(6151)).lessThan(0.16));

/**
 * The sheet's slope across it, and how much of that shows, 0..1, at so many
 * metres to the `pixel`. Laps fade by themselves, so the sheets' edges last
 * after the flutes have gone.
 */
export function ironSlope(along: Scalar, pixel: Scalar, ribbed: Node<"bool">) {
  const shown = float(1).sub(
    smoothstep(
      0.17,
      0.42,
      pixel.div(select(ribbed, float(RIB * 0.8), float(FLUTE)))
    )
  );

  const wave = sin(along.mul((2 * Math.PI) / FLUTE)).mul(FLUTE_STEEP);
  const lap = joint(along, SHEET, LAP, pixel).slope.mul(0.55);

  // Up one side of the rib and down the other.
  const rib = fract(along.div(RIB)).sub(0.5).mul(RIB);
  const soft = max(pixel.mul(0.5), 0.004);

  const side = smoothstep(float(RIB_TOP).sub(soft), soft.add(RIB_TOP), abs(rib))
    .sub(smoothstep(float(RIB_FOOT).sub(soft), soft.add(RIB_FOOT), abs(rib)))
    .mul(rib.sign())
    .mul(RIB_STEEP);

  return {
    slope: select(ribbed, side, wave).mul(shown).sub(lap),
    shown,
  };
}

/**
 * What a sheet's slopes add to its highlight's roughness squared: all those
 * too fine to be `shown`, and of the rest how much they turn within one
 * `pixel`, without which each flute's glint is thinner than that and the roof
 * shimmers.
 */
export function ironSpread(
  ribbed: Node<"bool">,
  shown?: Scalar,
  pixel?: Scalar
) {
  const all = select(ribbed, RIB_SPREAD, FLUTE_SPREAD);

  if (!shown || !pixel) return all;

  const turn = pixel.mul(
    select(
      ribbed,
      (RIB_STEEP * 2) / (RIB_FOOT - RIB_TOP),
      (FLUTE_STEEP * 2 * Math.PI) / FLUTE
    )
  );

  return mix(all, turn.mul(turn).div(6).min(all), shown.mul(shown));
}

/** What a roof's finish is, by its building. */
export function ironFinish(seed: Scalar, tone: Scalar) {
  const bare = smoothstep(BARE_TONE[0], BARE_TONE[1], tone).mul(
    select(hash(seed.add(3571)).lessThan(BARE), 1, 0)
  );

  const age = hash(seed.add(1873));

  return {
    bare,
    rough: mix(
      mix(PAINT_ROUGH[0], PAINT_ROUGH[1], age),
      mix(ZINC_ROUGH[0], ZINC_ROUGH[1], age),
      bare
    ),
  };
}

/**
 * Of a roof's grey, what's left under the metal's own reflection: all of it by
 * night, when there's next to no sky to reflect and far roofs are only grey.
 */
export const underMetal = (bare: Scalar) =>
  bare.mul(windowLights.oneMinus()).mul(-METAL).add(1);

/**
 * Lights `material`'s iron as iron: the sun's highlight stretched across the
 * flutes, and the sky's reflection. It gives back the second, to add to what
 * the surface emits.
 */
export function shineIron(
  material: MeshStandardNodeMaterial,
  {
    iron,
    grey,
    bare,
    rough,
    spread,
    across,
  }: {
    iron: Node<"bool">;
    /** The roof's own, before underMetal. */
    grey: Scalar;
    bare: Scalar;
    rough: Scalar;
    /** From ironSpread. */
    spread: Scalar;
    /** Level, across the sheet. */
    across: Node<"vec2">;
  }
) {
  const f0 = mix(PAINT, grey.mul(METAL * METAL_GAIN).clamp(0.08, 0.7), bare);

  lightWithSheen(material, {
    where: iron,
    f0,
    alpha: rough.mul(rough),
    spread,
    across: vec3(across.x, 0, across.y).transformDirection(cameraViewMatrix),
  });

  return Fn(() => {
    const shine = float(0).toVar();

    If(iron, () => {
      const turned = float(1)
        .sub(normalViewGeometry.dot(positionViewDirection).saturate())
        .pow(5);

      const reflection = positionViewDirection
        .negate()
        .reflect(normalViewGeometry)
        .transformDirection(cameraWorldMatrix);

      const sky = rendererNode(
        (renderer) =>
          cubeTexture(
            vehicleSkyFor(renderer).texture,
            reflection,
            float(SKY_BLUR)
          ).r
      );

      const mirrored = mix(f0, max(rough.oneMinus(), f0), turned);
      shine.assign(sky.mul(SKY_RANGE).mul(mirrored));
    });

    return shine;
  })();
}

/** Whether a pitched face is iron, and which way is across its sheets. */
export function farIron(profile: Scalar, normal = normalWorldGeometry) {
  const level = vec2(normal.z.negate(), normal.x);

  return {
    iron: floor(profile.div(1024))
      .mod(2)
      .greaterThan(0)
      .and(normal.y.greaterThan(0.6))
      .and(normal.y.lessThan(0.9985))
      .and(profile.mod(256).notEqual(TRIM_ROWS)),
    kind: floor(profile.div(256)).mod(4),
    across: level.div(max(level.length(), 1e-4)),
  };
}
