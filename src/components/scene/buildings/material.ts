import {
  FrontSide,
  MeshStandardNodeMaterial,
  type Light,
  type Node,
} from "three/webgpu";
import {
  Fn,
  If,
  abs,
  attribute,
  context,
  dot,
  exp,
  float,
  floor,
  fract,
  fwidth,
  hash,
  lightTargetDirection,
  max,
  min,
  mix,
  normalView,
  normalWorld,
  positionWorld,
  select,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { AO, AO_SHOWN, aoShown, skySeenAt } from "../ao";
import { rendererNode } from "../rendererResources";
import { bindingsFor } from "../lighting/bindings";
import { isSun } from "../environment";
import { createVenueGlow } from "../events/glow";
import { switchedOff } from "../stats";
import { createFloodlights } from "./floodlights";
import type { BuildingsManifest } from "./manifest";
import { ABOVE_GROUND } from "./decode";
import {
  DARK_BUILDINGS,
  OCCUPANCY_OFFSET,
  SEED_RANDOM,
  WINDOWLESS_SEED,
} from "./seed";

// Buildings in the scene's greys: one tone per building, roofs from black
// iron to pale membrane like the terrain's footprints, darker toward the
// street. A face is plain otherwise: noise laid over it (patches, streaks
// down the walls, grain) read worse than none.

/** Wall albedo range: dark brick and glass to pale concrete. */
const WALL = [0.12, 0.3];

/** Roofs, as the terrain shades footprints (surface.ts ROOF). */
const ROOF = 0.12;
const ROOF_SPREAD = [0.35, 1.9];

/** Walls are this rough. */
const WALL_ROUGHNESS = 0.85;

/**
 * Walls darken over this many metres above the ground, where there's no
 * ambient occlusion to do it (see the street shade below).
 */
const STREET_SHADE = 10;

/**
 * 0..1: how far through lighting-up, for night. Each window comes on at its
 * own moment in it, so the share lit climbs from none to windowsLit.
 */
export const windowLights = rendererNode(
  (renderer) => bindingsFor(renderer).windowLights
);

/** Share of windows with a light on, by the hour (see windowsLitAt). */
export const windowsLit = rendererNode(
  (renderer) => bindingsFor(renderer).windowsLit
);

/** Storey height and window bay width, metres. */
export const STOREY = 3.4;
export const BAY = 3;

/** Glass within each bay and storey, 0..1 across and up. */
const PANE_ACROSS = [0.18, 0.82];
const PANE_UP = [0.3, 0.85];
const GLASS = (PANE_ACROSS[1] - PANE_ACROSS[0]) * (PANE_UP[1] - PANE_UP[0]);

/**
 * Near white, for the scene's greys: a touch warm for homes, a touch cool
 * for the odd office tube.
 */
export const WARM = vec3(1, 0.96, 0.9);
export const COOL = vec3(0.92, 0.96, 1);
export const COOL_SHARE = 0.35;
export const WINDOW_BRIGHTNESS = 2;

/** Lit windows run 0.4 to 1.2 bright: on average. */
const WINDOW_MEAN = 0.8;

/**
 * Windows fade out as they shrink under a pixel, by bays or storeys per
 * pixel; the building's lights take over (see lights.ts).
 */
export const UNRESOLVED = [0.5, 1.2];

/**
 * Buildings with blank walls (stadium, sheds; the tile build flags them in
 * the seed's top bit) get a lamp every so often instead, at this height,
 * this share of them on all night.
 */
const LAMP_SPACING = 18;
const LAMP_HEIGHT = [3.6, 4.2];
const LAMP_WIDTH = 0.7;
const LAMPS_LIT = 0.5;
const LAMP_BRIGHTNESS = 2;

/**
 * Uplights at a landmark's foot: this far apart, metres, each a pool this
 * wide at the ground and widening by this much per metre up.
 */
const UPLIGHT_SPACING = 6;
const UPLIGHT_WIDTH = 0.8;
const UPLIGHT_SPREAD = 0.35;

/** A lit venue's uplights carry this far up its walls, m (exp(-h/reach)). */
const VENUE_REACH = 12;

/** More windows lit at street level, times. */
export const STREET_BUSIER = 1.6;

/**
 * Light from a lit window share of a wall, per m² of wall: what its windows
 * average out to when they're too small to see.
 */
export const WINDOW_GLOW = WINDOW_MEAN * GLASS;

/** Light from a blank wall's lamps, per metre along it. */
export const LAMP_GLOW =
  (LAMP_WIDTH *
    (LAMP_HEIGHT[1] - LAMP_HEIGHT[0]) *
    LAMPS_LIT *
    LAMP_BRIGHTNESS) /
  LAMP_SPACING;

// Lights on through the evening, dwindling after midnight; Wellington time.
// [hour, share lit]
const OCCUPANCY: [number, number][] = [
  [0, 0.14],
  [2, 0.07],
  [5, 0.05],
  [7, 0.16],
  [17, 0.22],
  [19, 0.28],
  [22, 0.22],
  [24, 0.14],
];

/** Share of the city's windows lit at a given moment. */
export function windowsLitAt(date: Date) {
  const parts = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);

  const part = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const hour = part("hour") + part("minute") / 60;
  const next = OCCUPANCY.findIndex(([h]) => h > hour);
  const [h0, v0] = OCCUPANCY[next - 1];
  const [h1, v1] = OCCUPANCY[next];

  return v0 + ((v1 - v0) * (hour - h0)) / (h1 - h0);
}

const ROOF_TONE_LEVELS = 31;

/**
 * A building's seed as stored (0..65535, whole) taken apart: its chance,
 * whether it's windowless, and its roof's tone from the aerial photos,
 * 0..1, or -1 where they didn't give one.
 */
export function splitSeed(stored) {
  const raw = floor(stored.add(0.5));
  const windowless = step(WINDOWLESS_SEED - 0.5, raw);
  const level = floor(raw.mod(WINDOWLESS_SEED).div(SEED_RANDOM));
  const seed = raw.sub(level.mul(SEED_RANDOM));
  const photo = level.sub(0.5).div(ROOF_TONE_LEVELS);

  return {
    seed,
    windowless,
    roofTone: select(level.greaterThan(0.5), photo, float(-1)),
  };
}

/**
 * Share of a building's windows lit on one storey: none in the dark ones,
 * and `street` times more at street level.
 */
export function windowShare(seed, street) {
  const occupied = hash(seed.add(OCCUPANCY_OFFSET));

  return min(
    windowsLit
      .mul(mix(0.2, 1.8, occupied))
      .mul(step(DARK_BUILDINGS, occupied))
      .mul(street),
    1
  );
}

/** 1 between lo and hi, edges softened over w. */
const band = (x, [lo, hi]: number[], w) =>
  smoothstep(w.negate(), w, x.sub(lo)).mul(
    smoothstep(w.negate(), w, float(hi).sub(x))
  );

/**
 * Vertices are in world space, on the exaggerated terrain at their real
 * height (tiles.ts), with their height above the building's ground and its
 * seed beside them. Geometry has no normals, so it's flat shaded from
 * screen-space derivatives.
 */
export function createBuildingMaterial({ origin }: BuildingsManifest) {
  // Height above the ground, seed, height above the building's ground: 0..1
  // (decode.ts EXTRA_SIZE).
  const extra = attribute("extra", "vec4");

  const material = new MeshStandardNodeMaterial({
    roughness: WALL_ROUGHNESS,
    metalness: 0,
    side: FrontSide,
  });

  // Both direct lobes multiply by max(N·L, 0). On walls facing away
  // from the light, skip the cloud, terrain and local shadow lookups.
  material.contextNode = context({
    getShadow({
      light,
      shadowColorNode,
    }: {
      light: Light;
      shadowColorNode: Node<"vec3">;
    }) {
      if (!isSun(light)) return shadowColorNode;

      return dot(normalView, lightTargetDirection(light))
        .greaterThan(0)
        .select(shadowColorNode, vec3(0));
    },
  });

  const aboveGround: any = varying(
    extra.x.mul(ABOVE_GROUND.range).add(ABOVE_GROUND.min)
  );

  // The same for every vertex of a building. The roof's grey is from the
  // aerial photos where they gave one (?off=rooftone: hashed, as it was).
  const parts = splitSeed(varying(extra.y).mul(65535));
  const { seed, windowless } = parts;
  const tone = hash(seed);
  const hashedRoof = hash(seed.add(7919));

  const roofTone = switchedOff("rooftone")
    ? hashedRoof
    : select(parts.roofTone.lessThan(0), hashedRoof, parts.roofTone);

  const roof = smoothstep(0.3, 0.6, abs(normalWorld.y));
  const wall = float(1).sub(roof);

  let albedo: any = mix(
    mix(WALL[0], WALL[1], tone),
    float(ROOF).mul(mix(ROOF_SPREAD[0], ROOF_SPREAD[1], roofTone)),
    roof
  );

  // The street shade: walls darker toward the ground, standing in for the
  // sky a street shuts off. The ambient occlusion works that out (../ao.ts),
  // so this is only what's left when that's out: faded away as it comes in,
  // and all there is where it isn't built. ?off=streetshade for none of it.
  if (!switchedOff("streetshade")) {
    const shade = mix(
      1,
      mix(0.55, 1, smoothstep(0, STREET_SHADE, aboveGround)),
      wall
    );

    albedo = albedo.mul(AO ? mix(shade, 1, aoShown) : shade);
  }

  // Bays along each wall and storeys up it, each with a pane of glass.
  const p = positionWorld;
  const across = vec2(normalWorld.z.negate(), normalWorld.x);
  const bay = dot(p.xz, across).div(max(across.length(), 1e-4)).div(BAY);

  // Counted from the building's ground, not the ground under each point of
  // the wall: on a hillside that slopes, and the storeys sloped with it.
  // ?off=levelstoreys for that.
  const storey = switchedOff("levelstoreys")
    ? aboveGround.div(STOREY)
    : varying(extra.z.mul(ABOVE_GROUND.range).add(ABOVE_GROUND.min)).div(
        STOREY
      );

  const footprint = vec2(fwidth(bay), fwidth(storey));

  const pane = band(fract(bay), PANE_ACROSS, footprint.x).mul(
    band(fract(storey), PANE_UP, footprint.y)
  );

  // Under a pixel, panes are averaged out (and lit ones fade).
  const resolved = float(1).sub(
    smoothstep(UNRESOLVED[0], UNRESOLVED[1], max(footprint.x, footprint.y))
  );

  // Only truly vertical faces: steep roofs don't get windows.
  const upright = float(1).sub(smoothstep(0.1, 0.25, abs(normalWorld.y)));

  // By day the walls are plain: the panes only show once they're lit.
  material.colorNode = vec3(albedo);

  // Windows by night: bays along each wall and storeys up it, a random few
  // lit in each building. Where a window shrinks under a pixel it fades
  // rather than sparkle, and the building's lights carry on for it.

  // Whole numbers for hash, which takes them as uints: bays from a 1e5 offset
  // (the map is ±7000 bays), storeys under 128. Storeys below the building's
  // ground (downhill, on a slope) count on from 100, apart from the rest.
  const level = floor(storey);
  const counted = select(level.lessThan(0), level.negate().add(99), level);

  const id = hash(
    floor(bay)
      .add(1e5)
      .add(hash(seed.mul(128).add(counted)).mul(1e6))
  );

  // Busier at street level: shops, lobbies, front rooms.
  const street = mix(STREET_BUSIER, 1, step(0.5, abs(level)));
  // Landmarks keep theirs on late.
  const floodlights = createFloodlights(origin);
  const hero = floodlights.lookup(p);
  // And venues while something's on in them (events/glow.ts).
  const venues = createVenueGlow(origin);
  const venue = venues.lookup(p);

  const share = max(
    max(windowShare(seed, street), min(hero.windows.mul(street), 1)),
    venue.windows
  );

  // The lowest ids switch on first, so the lit ones only ever add to.
  const lit = step(id, share.mul(windowLights));
  const colour = mix(WARM, COOL, step(1 - COOL_SHARE, hash(id.mul(1e6))));

  const window = colour
    .mul(mix(0.4, 1.2, hash(id.mul(1e6).add(7))))
    .mul(pane)
    .mul(lit);

  const windows = window.mul(resolved);

  const lampBay = bay.mul(BAY / LAMP_SPACING);
  const lampId = hash(floor(lampBay).add(1e5).add(hash(seed).mul(1e6)));
  const halfWidth = (LAMP_WIDTH / LAMP_SPACING) * 0.5;

  const lamp = band(
    fract(lampBay),
    [0.5 - halfWidth, 0.5 + halfWidth],
    fwidth(lampBay)
  )
    .mul(band(aboveGround, LAMP_HEIGHT, fwidth(aboveGround)))
    .mul(step(lampId, windowLights.mul(LAMPS_LIT)));

  const lampAverage =
    ((LAMP_WIDTH * (LAMP_HEIGHT[1] - LAMP_HEIGHT[0])) /
      (LAMP_SPACING * STOREY)) *
    LAMPS_LIT;

  const lamps = WARM.mul(
    mix(
      windowLights.mul(lampAverage),
      lamp.mul(LAMP_BRIGHTNESS),
      float(1).sub(smoothstep(0.03, 0.08, fwidth(lampBay)))
    )
  );

  // Uplights along a landmark's walls, each a pool of light spreading as it
  // climbs. Far off, where the pools blur together, their average.
  const along = dot(p.xz, across)
    .div(max(across.length(), 1e-4))
    .div(UPLIGHT_SPACING);

  const spread = aboveGround.mul(UPLIGHT_SPREAD).add(UPLIGHT_WIDTH);
  const offset = fract(along).sub(0.5).mul(UPLIGHT_SPACING).div(spread);

  const walls = Fn(() => {
    // Evaluate derivatives before branching on the wall's lighting.
    const footprint = fwidth(along).toVar();
    const light = float(0).toVar();

    If(hero.flood.greaterThan(0).or(venue.flood.greaterThan(0)), () => {
      const pools = mix(
        exp(offset.mul(offset).negate()),
        min(spread.mul(Math.sqrt(Math.PI) / UPLIGHT_SPACING), 1),
        smoothstep(0.15, 0.4, footprint)
      );

      light.assign(
        hero.flood
          .mul(pools)
          .mul(exp(max(aboveGround, 0).div(hero.reach).negate()))
          .add(
            venue.flood
              .mul(pools)
              .mul(exp(max(aboveGround, 0).div(VENUE_REACH).negate()))
          )
          .mul(upright)
      );
    });

    return light;
  })();

  const flood = walls.add(hero.crown.add(venue.crown).mul(roof));

  // Floodlights come on at dusk, ahead of most windows. By day none of it
  // shows, so it's skipped: about 0.45 ms at 2160x1350 on an M1. The branch
  // is on a uniform, so the derivatives above may sit inside it.
  material.emissiveNode = Fn(() => {
    const emitted = vec3(0).toVar();

    If(windowLights.greaterThan(0), () => {
      emitted.assign(
        mix(windows, lamps, windowless)
          .mul(upright)
          .mul(WINDOW_BRIGHTNESS)
          .add(
            WARM.mul(albedo)
              .mul(flood)
              .mul(smoothstep(0, 0.2, windowLights))
          )
      );
    });

    return emitted;
  })();

  // The sky's light less what the buildings and the ground around a point
  // shut off, by the last frame's depth (../ao.ts).
  if (AO) material.aoNode = skySeenAt(positionWorld);

  // And that alone, to look at (?aoshow).
  if (AO_SHOWN) {
    material.colorNode = vec3(0);
    material.emissiveNode = vec3(skySeenAt(positionWorld).mul(0.04));
  }

  material.addEventListener("dispose", () => {
    floodlights.map.dispose();
    venues.map.dispose();
  });

  return material;
}
