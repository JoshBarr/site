import { city } from "../../../city";
import { FrontSide, MeshStandardNodeMaterial, type Node } from "three/webgpu";
import {
  abs,
  attribute,
  dot,
  float,
  floor,
  fract,
  hash,
  max,
  min,
  mix,
  normalWorldGeometry,
  positionGeometry,
  positionWorld,
  property,
  select,
  smoothstep,
  step,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import { AO, AO_SHOWN, aoShown, skySeenAt } from "../ao";
import { bindingsFor } from "../lighting/bindings";
import { rendererNode } from "../rendererResources";
import { switchedOff } from "../stats";
import { ABOVE_GROUND } from "./decode";
import {
  OPENINGS,
  DARK_BUILDINGS,
  LATER_ROWS,
  OCCUPANCY_OFFSET,
  ROOF_NORMAL,
  ROOF_TONES,
  SEED_RANDOM,
  STOREY,
  TOWER_ROWS,
  TRIM_END_WORD,
  CAP_ROWS,
  TRIM_ROWS,
  WALL_TONES,
  WINDOWLESS_SEED,
} from "./seed";

// What every shade of a building is made from (./material.ts, ./distant.ts):
// its greys, where it is on its wall, and the shapes of its windows.

/**
 * Wall albedo, black paint to white, as far apart as they really are: black
 * is about a twentieth of white. Most of the city is painted pale, so this
 * averages 0.21.
 */
const WALL = [0.018, 0.34];

/**
 * Roofs, as the terrain shades footprints (surface.ts ROOF), and what share of
 * that they can be: build_roof_tones.py has the same.
 */
const ROOF = 0.12;
const ROOF_SPREAD = [0.12, 3.2];

/** Walls are this rough. */
export const WALL_ROUGHNESS = 0.85;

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

/** Window bay width, metres. */
export const BAY = 3;

/** Glass within each bay and storey, 0..1 across and up. */
const HALF_WIDTH = [0.255, 0.385];
const SILL = [0.24, 0.36];
const HEAD = 0.85;

const GLASS =
  (HALF_WIDTH[0] + HALF_WIDTH[1]) * (HEAD - (SILL[0] + SILL[1]) / 2);

// Neutral window light at both ranges. The wall lamps and floodlights
// retain their original tint.
export const WINDOW_LIGHT = vec3(0.96);
export const WARM = vec3(1, 0.96, 0.9);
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
export const LAMP_SPACING = 18;
const LAMP_HEIGHT = [3.6, 4.2];
const LAMP_WIDTH = 0.7;
const LAMPS_LIT = 0.5;
const LAMP_BRIGHTNESS = 2;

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
    timeZone: city.timeZone,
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

/**
 * A building's seed as stored (0..65535, whole) taken apart: its chance,
 * whether it's windowless, and how pale its walls and its roof are, 0..1.
 */
export function splitSeed(stored) {
  const raw = floor(stored.add(0.5));
  const windowless = step(WINDOWLESS_SEED - 0.5, raw);
  const level = floor(raw.mod(WINDOWLESS_SEED).div(SEED_RANDOM));
  const seed = raw.sub(level.mul(SEED_RANDOM));

  return {
    seed,
    windowless,
    wallTone: floor(seed.mod(SEED_RANDOM).div(SEED_RANDOM / WALL_TONES)).div(
      WALL_TONES - 1
    ),
    // A tower's walls have none (decode.ts).
    roofTone: max(level.sub(0.5), 0).div(ROOF_TONES),
  };
}

/**
 * Share of a building's windows lit on one storey: none in the dark ones,
 * and `street` times more at street level.
 */
export function windowShare(
  seed,
  street: Node<"float">,
  occupied: Node<"float"> = hash(seed.add(OCCUPANCY_OFFSET))
) {
  return min(
    windowsLit
      .mul(mix(0.2, 1.8, occupied))
      .mul(step(DARK_BUILDINGS, occupied))
      .mul(street),
    1
  );
}

/** 1 between lo and hi, edges softened over w. */
export const band = (x, [lo, hi]: (number | Node<"float">)[], w) =>
  smoothstep(w.negate(), w, x.sub(lo)).mul(
    smoothstep(w.negate(), w, x.negate().add(hi))
  );

/**
 * Values several parts of a material read, each worked out once.
 *
 * three writes a node's code out again in every branch, and again for the
 * normal, that comes to it before the body of the shader has. With the wall's
 * openings behind the colour, the cladding, the glass and the night's lights,
 * their lookup was in the shader 28 times and buildings cost 8 ms of a night
 * frame. `settle` gives a value a variable of its own; `run`, called before
 * anything reads one, fills them in the order they were settled.
 */
export function createSettled() {
  const values: (() => void)[] = [];

  return {
    settle<T extends "bool" | "float" | "vec2" | "vec3" | "vec4">(
      type: T,
      node: Node
    ) {
      // Loosely typed, as the callers' nodes are: TSL's selects lose theirs.
      const held: any = property(type, `settled${values.length}`);
      values.push(() => held.assign(node));

      // SAFETY: `T` is the type the property was made with.
      return held as Node<T>;
    },
    run() {
      for (const fill of values) fill();
    },
  };
}

/** Steps of tone look about even in a wall's cube root, and a roof's square. */
const wallGrey = (tone: any) =>
  mix(Math.cbrt(WALL[0]), Math.cbrt(WALL[1]), tone).pow3();

const roofGrey = (tone: any) =>
  mix(Math.sqrt(ROOF_SPREAD[0]), Math.sqrt(ROOF_SPREAD[1]), tone)
    .pow2()
    .mul(ROOF);

/**
 * A building's grey, roof or wall by how the face is turned, `aboveGround` m
 * up, as its photos have it (?off=tones: hashed, as it was).
 */
export function greyOf(
  { seed, wallTone, roofTone }: { seed: any; wallTone: any; roofTone: any },
  aboveGround: any,
  flat: Node<"vec3"> = normalWorldGeometry
) {
  const roof = smoothstep(0.3, 0.6, abs(flat.y));

  let albedo: any = switchedOff("tones")
    ? mix(
        mix(0.12, 0.3, hash(seed)),
        mix(0.35, 1.9, hash(seed.add(7919))).mul(ROOF),
        roof
      )
    : mix(wallGrey(wallTone), roofGrey(roofTone), roof);

  // The street shade: walls darker toward the ground, standing in for the
  // sky a street shuts off. The ambient occlusion works that out (../ao.ts),
  // so this is only what's left when that's out: faded away as it comes in,
  // and all there is where it isn't built. ?off=streetshade for none of it.
  if (!switchedOff("streetshade")) {
    const shade = mix(
      1,
      mix(0.55, 1, smoothstep(0, STREET_SHADE, aboveGround)),
      float(1).sub(roof)
    );

    albedo = albedo.mul(AO ? mix(shade, 1, aoShown) : shade);
  }

  return { albedo, roof };
}

/** Painted timber: mostly pale, and dark on about one house in four. */
export function trimGrey(seed: Node<"float">) {
  const chance = hash(seed.add(9173));

  return select(
    chance.lessThan(0.25),
    mix(0.07, 0.14, chance.mul(4)),
    mix(0.32, 0.46, chance)
  );
}

/** How far up a fascia it is, or in under a soffit, 0..1 (decode.ts). */
export const acrossTrim = (up: Node<"float">) =>
  up
    .sub(ABOVE_GROUND.min)
    .mul(65535 / ABOVE_GROUND.range / TRIM_END_WORD)
    .clamp(0, 1);

/** What every shade of a building starts from. */
export function createWallMaterial() {
  const material = new MeshStandardNodeMaterial({
    roughness: WALL_ROUGHNESS,
    metalness: 0,
    side: FrontSide,
  });

  return material;
}

/**
 * The sky's light on a building less what the others and the ground shut
 * off, by the last frame's depth (../ao.ts).
 */
export function occlude(material: MeshStandardNodeMaterial) {
  if (AO) material.aoNode = skySeenAt(positionWorld);

  // And that alone, to look at (?aoshow).
  if (AO_SHOWN) {
    material.colorNode = vec3(0);
    material.emissiveNode = vec3(skySeenAt(positionWorld).mul(0.04));
  }

  return material;
}

/** Whether a vertex is on a measured tower's wall, by its rows. */
export const isTower = (rows: Node<"float">) =>
  rows.greaterThanEqual(TOWER_ROWS).and(rows.lessThan(TOWER_ROWS + 4));

/** Which way up a face is: 1 for a wall, 0 for a roof. */
export const uprightness = (normal: Node<"vec3">) =>
  float(1).sub(smoothstep(0.1, 0.25, abs(normal.y)));

/** Share of a blank wall its lamps light, seen from too far to tell them. */
export const LAMP_AVERAGE =
  ((LAMP_WIDTH * (LAMP_HEIGHT[1] - LAMP_HEIGHT[0])) / (LAMP_SPACING * STOREY)) *
  LAMPS_LIT;

/**
 * What a building's vertices say of it (decode.ts), as the pixels get it.
 * `aboveGround` is m above the ground there; `up`, above the building's own,
 * so hills don't tip its storeys.
 */
export function wallOf() {
  // Local height, seed, building-relative height and façade.
  const extra = attribute("extra", "vec4");
  const profile = extra.w.mul(65535).round();
  const rows = profile.mod(256);
  const tower = isTower(rows);
  const towerUV = extra.xz.mul(65535 / 32);

  const height = select(
    tower,
    towerUV.y.mul(3.6),
    extra.x.mul(ABOVE_GROUND.range).add(ABOVE_GROUND.min)
  );

  // End on a whole bay at each wall corner. The vertices are shared
  // between faces, so interpolate all four street directions and pick
  // the wall's direction in the fragment. Very short returns can stay
  // blank. No extra tile attributes or splits at corners.
  const { x: east, z: south } = positionGeometry;
  const phase = hash(extra.y.mul(65535).round().mod(SEED_RANDOM).add(1237));

  // Mapped panels reuse the grid varying for local UV, id and width.
  // Decode corner bits before interpolation. Occupancy stays constant
  // across the entire opening, including those spanning a storey line.
  const corner = extra.z.mul(65535).round();

  // Space the broader 1970s picture windows further apart. A townhouse
  // module is two narrower bays, one for an entry and one for a slider.
  const later = rows
    .greaterThanEqual(LATER_ROWS)
    .and(rows.lessThan(LATER_ROWS + 16));

  const variant = floor(profile.div(2048)).mod(4);

  const spacing = select(
    later,
    select(
      variant.equal(0),
      3.35,
      select(variant.equal(1), 4.1, select(variant.equal(2), 3.1, 2.55))
    ),
    BAY
  );

  // A board has where it is across it there.
  const panels = rows
    .greaterThanEqual(208)
    .and(rows.lessThan(TRIM_ROWS).or(rows.greaterThan(CAP_ROWS)));

  return {
    aboveGround: varying(height),
    up: varying(
      select(
        panels,
        height,
        extra.z.mul(ABOVE_GROUND.range).add(ABOVE_GROUND.min)
      )
    ),
    /**
     * The same for every vertex of a building. Flat, though it needn't be:
     * with nothing flat to tell them apart, the M1 shades a pixel where two
     * faces share an edge as if they were one, and gets which way it's turned
     * wrong. It shows as black specks along the hips of far roofs.
     */
    parts: splitSeed(
      varying(extra.y).setInterpolation("flat", "first").mul(65535)
    ),
    /** One constant per face: its first corner's (./farIndex.ts). */
    profile: varying(extra.w)
      .setInterpolation("flat", "first")
      .mul(65535)
      .round(),
    ends: varying(
      select(
        tower,
        vec4(towerUV, 0, 0),
        select(
          panels,
          vec4(
            corner.mod(2),
            floor(corner.div(2)).mod(2),
            floor(corner.div(8)),
            floor(corner.div(4)).mod(2)
          ),
          vec4(
            east,
            south,
            east.add(south).mul(Math.SQRT1_2),
            east.sub(south).mul(Math.SQRT1_2)
          )
            .div(spacing)
            .add(phase)
            .floor()
        )
      )
    ),
  };
}

/**
 * Which way a face is turned: a roof's plane by its corners, which have it
 * in place of their heights (roofPlanes.ts), and anything else by itself.
 */
export function facing({
  aboveGround,
  up,
  flat,
}: {
  aboveGround: Node<"float">;
  up: Node<"float">;
  flat: Node<"vec3">;
}) {
  const word = (height: Node<"float">) =>
    height.sub(ABOVE_GROUND.min).mul(65535 / ABOVE_GROUND.range);

  const last = word(up);
  const plane = last.greaterThan(ROOF_NORMAL.from - 0.5);

  const x = word(aboveGround)
    .mul(2 / 65535)
    .sub(1);

  const z = last
    .sub(ROOF_NORMAL.from)
    .mul(2 / ROOF_NORMAL.steps)
    .sub(1);

  const y = max(float(1).sub(x.mul(x)).sub(z.mul(z)), 0).sqrt();

  return {
    plane,
    normal: select(plane, vec3(x, y, z), flat),
  };
}

/** Which bay of a wall it is, by the way the wall faces (see wallOf). */
export function bayAlong(ends: any, axis: any) {
  const diagonal = axis.x.mul(axis.y);

  return mix(
    dot(ends.xy, axis),
    select(diagonal.greaterThan(0), ends.z, ends.w).mul(axis.x),
    abs(diagonal)
  );
}

/** Which storey `up` m is on, from 0. */
export function storeyAt(up: any, profile: any, style: any, postwar: any) {
  const rise = floor(profile.div(8192)).mul(0.25);

  // Keep downhill foundations blank below the surveyed window rows.
  return select(style.equal(OPENINGS.plain), up, max(up.sub(rise), 0)).div(
    select(postwar, 2.85, STOREY)
  );
}

/**
 * A tower's openings, `x` and `y` 0..1 across and up each: punched, ribbons,
 * continuous fins and curtain wall.
 */
export function towerOpening(face: any, x: any, y: any, footprint: any) {
  const pattern = face.sub(TOWER_ROWS);

  const margin = select(
    pattern.equal(0),
    0.2,
    select(pattern.equal(2), 0.18, 0.025)
  );

  const belt = select(pattern.lessThan(2), 0.19, 0.045);

  return band(x, [margin, float(1).sub(margin)], footprint.x).mul(
    band(y, [belt, float(1).sub(belt)], footprint.y)
  );
}

/**
 * The window in one bay of one storey, or the front door. Narrow sash,
 * paired sash in bay villas and broad bungalow windows. Use the same opening
 * for the reflected sky and the light behind it.
 */
export function windowShape({ seed, style, postwar, bay, level }: any) {
  const state = style.equal(OPENINGS.state);
  const split = style.equal(OPENINGS.split);
  const stucco = style.equal(OPENINGS.stucco);
  const width = hash(seed.add(6037));

  // Vary rooms on the same wall. Narrow utility lights alternate
  // with picture windows and sliders. Never vary within one opening.
  const room = hash(bay.add(seed.mul(123)).add(level.mul(71))).toVar();
  const small = room.lessThan(0.22);

  const entry = level
    .equal(0)
    .and(style.greaterThan(0))
    .and(room.greaterThan(0.87));

  const upper = level.greaterThan(0);

  const traditional = select(
    style.equal(OPENINGS.plain),
    mix(HALF_WIDTH[0], HALF_WIDTH[1], width),
    select(
      style.equal(OPENINGS.sash),
      mix(0.18, 0.22, width),
      mix(0.32, 0.39, width)
    )
  );

  const later = select(
    state,
    select(small, 0.15, 0.31),
    select(
      split,
      select(small, 0.19, 0.415),
      select(stucco, select(small, 0.17, 0.34), select(upper, 0.27, 0.427))
    )
  );

  const half = select(entry, 0.15, select(postwar, later, traditional)).toVar();
  const centre = select(postwar.and(entry.not()), mix(0.45, 0.55, room), 0.5);

  const baseSill = select(
    style.equal(OPENINGS.sash).or(style.equal(OPENINGS.bay)),
    0.22,
    select(
      style.equal(OPENINGS.bungalow),
      0.32,
      mix(SILL[0], SILL[1], hash(seed.add(3517)))
    )
  );

  const sill = select(
    entry,
    0.015,
    select(
      postwar,
      select(
        style.equal(OPENINGS.terrace),
        select(upper, 0.17, 0.055),
        select(small, 0.44, select(state, 0.3, select(split, 0.22, 0.14)))
      ),
      baseSill
    )
  ).toVar();

  return {
    entry,
    small,
    half,
    centre,
    left: centre.sub(half),
    right: centre.add(half),
    sill,
    head: select(entry, 0.75, select(postwar, 0.8, HEAD)),
  };
}

/**
 * The storey's number to hash: floors below the building's ground (downhill
 * on a slope) count from 100, apart from the rest.
 */
const counted = (level: any) =>
  select(level.lessThan(0), level.negate().add(99), level);

/** The chance a window comes up with, 0..1, whole bays and storeys hashed. */
export const windowChance = (seed: any, bay: any, level: any) =>
  hash(bay.add(1e5).add(hash(seed.mul(128).add(counted(level))).mul(1e6)));

/** How bright a lit window is, by its chance. */
export const windowLight = (chance: any) =>
  WINDOW_LIGHT.mul(mix(0.4, 1.2, hash(chance.mul(1e6).add(7))));

/**
 * A blank wall's lamps: `bay` along it in their spacing, `aboveGround` m up,
 * for a pixel `across` bays and `high` m.
 */
export function lampsAt(
  { seed, bay, aboveGround }: { seed: any; bay: any; aboveGround: any },
  across: any,
  high: any
) {
  const id = hash(floor(bay).add(1e5).add(hash(seed).mul(1e6)));
  const halfWidth = (LAMP_WIDTH / LAMP_SPACING) * 0.5;

  const lamp = band(fract(bay), [0.5 - halfWidth, 0.5 + halfWidth], across)
    .mul(band(aboveGround, LAMP_HEIGHT, high))
    .mul(step(id, windowLights.mul(LAMPS_LIT)));

  return WARM.mul(
    mix(
      windowLights.mul(LAMP_AVERAGE),
      lamp.mul(LAMP_BRIGHTNESS),
      float(1).sub(smoothstep(0.03, 0.08, across))
    )
  );
}
