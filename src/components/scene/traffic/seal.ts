import type { Node } from "three/webgpu";
import {
  Fn,
  abs,
  context,
  faceDirection,
  float,
  floor,
  fract,
  fwidth,
  min,
  mix,
  normalWorldGeometry,
  positionWorld,
  select,
  smoothstep,
  transformNormalToView,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { rainRate } from "../clouds/rainField";
import { switchedOff } from "../stats";
import { sealNoise } from "./sealNoise";

// What age, traffic and rain do to a road's seal: tones that vary along it,
// polished wheel tracks, grime at its edges, paint worn off the high chips,
// and in the rain a film of water that darkens it and mirrors the sky.
//
//   ?off=worn     the even grey and whole lines there were before
//   ?off=wetroads dry in any weather
//   ?off=bumps    flat, where its chips stand up from it and catch the light;
//                 ?bumps=2 stands them twice as high

/** Whether a part's built, by ?off=. Off the page, in tests, they all are. */
const built = (part: string) =>
  typeof location === "undefined" || !switchedOff(part);

/** How high its chips stand, as many times what's drawn: 0 flat. */
const BUMPS = (() => {
  if (!built("bumps")) return 0;

  if (typeof location === "undefined") return 1;

  return Number(new URLSearchParams(location.search).get("bumps") || 1) || 0;
})();

/** A lane's width, m, as the markings have it (./markings.ts). */
export const LANE_M = 3.4;

/** The wheel tracks' middles, from the lane's, of its width; half a track, m. */
const TRACK = 0.25;
const TRACK_HALF = [0.1, 0.5];

/** Of a lane, what the tracks cover: their mean once they're too fine to see. */
const TRACK_MEAN = 0.32;

/** Shares of the seal's tone each takes off, or the noises swing it by. */
const TRACK_DARK = 0.13;
const EDGE_DARK = 0.26;
const BROAD = 0.16;
const PATCHES = 0.13;
const GRAIN = 0.19;

/** The drift in its tone at `at` m across the ground, -1..1, 32 m to a cell. */
const broadAt = (at: Node<"vec2">) => sealNoise(at, 0.031).x;

/** Its patches, of a couple of metres, where it's sunk or been mended. */
export const patchAt = (at: Node<"vec2">) => sealNoise(at, 0.45).x;

/** Its speckle, of 5 cm, stronger for what's lost reading between texels. */
export const grainAt = (at: Node<"vec2">) => sealNoise(at, 22).x.mul(1.3);

/** Dry chip seal, and how much smoother its tracks are worn. */
const DRY = 0.94;
const POLISH = 0.1;

/** Under water: standing in the low places, and only a film on the chips. */
const POOLED = 0.26;
const FILM = 0.38;

/** Wet stone's darker than dry: the share of its tone that's left. */
const SOAKED = 0.5;

/** How nearly level it lies: it still runs with the camber. */
const LEVEL = 0.92;

/**
 * The seal's relief: its chips and a swell under them, each how many to the
 * metre and how steeply they lean. A real chip's a centimetre, too fine to
 * see from where the camera goes, so these are some seven times that. The
 * swell's the same noise turned, so the two never line up again.
 */
const CHIP = { scale: 14, lean: 0.11 };
const SWELL = { scale: 5, lean: 0.045 };

/** The share of it that stands out of the wet. */
const PROUD = 0.5;

/** Rain that starts to wet the road, and has it wet all over, mm/h. */
export const WETTING = [0.05, 1];

/**
 * A surface that mirrors what of the sky's light it doesn't take in
 * (../lighting/matte.ts).
 */
export const mirrorsSky = () => context({ mirrorsSky: true });

/**
 * 0 dry to 1 wet through, by the rain falling at the surface. Worked out at
 * the vertices: the rain's field is half a kilometre a texel.
 */
export function wetness(): Node<"float"> {
  if (!built("wetroads")) return float(0);

  return varying(
    smoothstep(WETTING[0], WETTING[1], rainRate(positionWorld.xz))
  );
}

/**
 * A road's normal as it gets wet: water lies level, whatever the ground under
 * it does. A road's laid in flat lengths, and mirrored seen along it, each
 * change of grade between them would be a line across it. Kerbs and walls,
 * which it runs off, keep their own. Seal of a `rough`ness gets its chips,
 * but where it's smooth with standing water.
 */
export function levelled(
  wet: Node<"float">,
  rough: Node<"float">,
  flat = false
) {
  const laid = lying(wet, flat);

  if (!BUMPS) return transformNormalToView(laid);

  return transformNormalToView(laid.add(chips(wet, rough)).normalize());
}

/**
 * The normal a lamp has to be in front of to light a road, or null for its
 * own. Head lamps all but skim it, and the lean of a chip would have them
 * on or off.
 */
export const facing = (wet: Node<"float">, flat = false) =>
  BUMPS ? lying(wet, flat) : null;

/** A road's normal in the world, without its chips. */
function lying(wet: Node<"float">, flat: boolean) {
  // three turns a back face's normal round only where it's left to pick the
  // normal itself, and the highways are laid face down.
  // Derivatives already orient flat normals towards the viewer.
  const own = flat
    ? normalWorldGeometry
    : normalWorldGeometry.mul(faceDirection);

  const lies = smoothstep(0.7, 0.95, own.y).mul(wet).mul(LEVEL);

  return mix(own, vec3(0, 1, 0), lies).normalize();
}

/** What the chips lean a road's normal by. */
function chips(wet: Node<"float">, rough: Node<"float">) {
  const { x, y } = positionWorld.xz;
  const turned = vec2(x.mul(0.8).sub(y.mul(0.6)), x.mul(0.6).add(y.mul(0.8)));

  const leans = (at: Node<"vec2">, { scale, lean }: typeof CHIP) =>
    sealNoise(at, scale).mul(lean * BUMPS);

  const lean = leans(positionWorld.xz, CHIP).add(leans(turned, SWELL));
  const proud = smoothstep(POOLED, FILM, rough).mul(mix(1, PROUD, wet));

  return vec3(lean.x, 0, lean.y).mul(proud);
}

/**
 * What the wet does to a surface: `tone` left of its colour, and how rough it
 * is. `low` is 0..1, how readily water stands there.
 */
export function wetted(
  wet: Node<"float">,
  low: Node<"float">,
  dry: Node<"float">
) {
  return {
    tone: mix(1, SOAKED, wet),
    roughness: mix(dry, mix(FILM, POOLED, low), wet),
  };
}

/**
 * A road's wear at `mark` (see roadColor), as a vec4: the seal's tone, as
 * many times its colour; the share of the paint left on it; its roughness;
 * and `wet`, how wet it is.
 */
export function wornSeal(mark: Node<"vec4">, wet: Node<"float">) {
  if (!built("worn")) {
    const { tone, roughness } = wetted(wet, float(0.5), float(DRY));

    return vec4(tone, 1, roughness, wet);
  }

  return Fn(() => {
    const world = positionWorld.xz;
    const blur = fwidth(mark.x).mul(LANE_M).toVar();
    const broad = broadAt(world);
    const patch = patchAt(world).toVar();
    const grain = grainAt(world).toVar();

    const across = mark.x;
    const lanes = mark.z;

    // A two-way highway's other side is past its last lane, not a kerb, or
    // before its first where they're counted from the centre line.
    const twoWay = mark.w.greaterThan(0.5).and(mark.w.lessThan(1.5));
    const fromCentre = mark.w.greaterThan(1.5).and(mark.w.lessThan(2.5));
    const near = select(fromCentre, float(9), across);
    const far = select(twoWay, float(9), lanes.sub(across));

    const inward = min(near, far).mul(LANE_M).toVar();
    const edge = smoothstep(-0.25, 0.55, inward).oneMinus();

    const track = abs(abs(fract(across).sub(0.5)).sub(TRACK))
      .mul(LANE_M)
      .toVar();

    // Unmarked seal has no lanes: its marks all say half way over the first.
    const tracks = mix(
      TRACK_MEAN,
      smoothstep(TRACK_HALF[0], TRACK_HALF[1], track).oneMinus(),
      smoothstep(0.15, 0.6, blur).oneMinus()
    )
      .mul(smoothstep(0, 0.1, inward))
      .mul(select(floor(across).lessThan(lanes), 1, 0))
      .toVar();

    const tone = float(1)
      .add(broad.mul(BROAD))
      .add(patch.mul(PATCHES))
      .add(grain.mul(GRAIN))
      .sub(tracks.mul(TRACK_DARK))
      .mul(edge.mul(EDGE_DARK).oneMinus());

    const paint = paintLeft(patch, grain);

    // Water lies in the ruts, the gutters and wherever the seal has sunk.
    const low = smoothstep(
      -0.25,
      0.6,
      tracks.mul(0.3).add(edge.mul(0.35)).sub(patch.mul(0.6))
    );

    const { tone: soaked, roughness } = wetted(
      wet,
      low,
      float(DRY).sub(tracks.mul(POLISH))
    );

    return vec4(tone.mul(soaked), paint, roughness, wet);
  })();
}

/** The share of a line still on the road, by the noises in its seal. */
export function paintLeft(patch: Node<"float">, grain: Node<"float">) {
  if (!built("worn")) return float(1);

  return smoothstep(-0.05, 0.75, patch.add(grain.mul(0.9)).add(0.12))
    .mul(0.75)
    .oneMinus();
}
