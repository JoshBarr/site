import { spill } from "../air/localLights";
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
  cameraPosition,
  cameraViewMatrix,
  cameraWorldMatrix,
  cubeTexture,
  context,
  dFdx,
  dFdy,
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
  normalViewGeometry,
  normalWorldGeometry,
  positionGeometry,
  positionViewDirection,
  positionWorld,
  select,
  sign,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { AO, AO_SHOWN, aoShown, skySeenAt } from "../ao";
import { rendererNode } from "../rendererResources";
import { bindingsFor } from "../lighting/bindings";
import { isSun } from "../environment";
import { createVenueGlow } from "../events/glow";
import { switchedOff } from "../stats";
import { SKY_RANGE, vehicleSkyFor } from "../traffic/vehicleSky";
import { STYLE, FORM } from "./character";
import { interior } from "./interior";
import { roomMap } from "./roomMap";
import { cladding, ironSlope } from "./finishes";
import { createFloodlights } from "./floodlights";
import type { BuildingsManifest } from "./manifest";
import { ABOVE_GROUND } from "./decode";
import { WALL as LAYOUT_WALL, WindowAtlas, wallOpening } from "./windowAtlas";
import {
  CLADDING,
  DARK_BUILDINGS,
  LATER_ROWS,
  TOWER_ROWS,
  OCCUPANCY_OFFSET,
  SEED_RANDOM,
  STOREY,
  WINDOWLESS_SEED,
} from "./seed";

// Buildings in the scene's greys: one tone per building, roofs from black
// iron to pale membrane like the terrain's footprints, darker toward the
// street. Cladding and sheet profiles affect only the lighting normal.

/** Wall albedo range: dark brick and glass to pale concrete. */
const WALL = [0.12, 0.3];

/** Roofs, as the terrain shades footprints (surface.ts ROOF). */
const ROOF = 0.12;
const ROOF_SPREAD = [0.35, 1.9];

/** Walls are this rough. */
const WALL_ROUGHNESS = 0.85;

/** Distance fades in metres, in addition to the projected pixel limits. */
const ROOM_FADE = [24, 48];
const FINISH_FADE = [60, 95];
const FRAME_FADE = [145, 240];
const TOWER_FADE = [370, 640];

/** Past the last visible frame or reflection, only night lighting needs the panes. */
export function facadeReach(towers: boolean) {
  return towers ? TOWER_FADE[1] : FRAME_FADE[1];
}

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

export { STOREY };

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
const band = (x, [lo, hi]: (number | Node<"float">)[], w) =>
  smoothstep(w.negate(), w, x.sub(lo)).mul(
    smoothstep(w.negate(), w, x.negate().add(hi))
  );

/** The two camera draws share the same landmark and venue maps. */
export function createBuildingMaterials(
  { origin }: BuildingsManifest,
  split: boolean,
  atlas?: WindowAtlas
) {
  const floodlights = createFloodlights(origin);
  const venues = createVenueGlow(origin);
  const material = createBuildingMaterial(floodlights, venues, false, atlas);

  const distant = split
    ? createBuildingMaterial(floodlights, venues, true, atlas)
    : undefined;

  material.addEventListener("dispose", () => {
    distant?.dispose();
    floodlights.map.dispose();
    venues.map.dispose();
  });

  return { material, distant };
}

/**
 * Vertices are in world space, on the exaggerated terrain at their real
 * height (tiles.ts), with their height above the building's ground and its
 * seed beside them. Geometry has no normals, so it's flat shaded from
 * screen-space derivatives.
 */
function createBuildingMaterial(
  floodlights: ReturnType<typeof createFloodlights>,
  venues: ReturnType<typeof createVenueGlow>,
  distant: boolean,
  atlas?: WindowAtlas
) {
  // Local height, seed, building-relative height and façade (decode.ts).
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

  const vertexProfile = extra.w.mul(65535).round();
  const vertexRows = vertexProfile.mod(256);

  const towerVertex = vertexRows
    .greaterThanEqual(TOWER_ROWS)
    .and(vertexRows.lessThan(TOWER_ROWS + 4));

  const towerUV = extra.xz.mul(65535 / 32);

  const aboveGround: any = varying(
    select(
      towerVertex,
      towerUV.y.mul(3.6),
      extra.x.mul(ABOVE_GROUND.range).add(ABOVE_GROUND.min)
    )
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

  const roof = smoothstep(0.3, 0.6, abs(normalWorldGeometry.y));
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

  // The geometric normal determines the wall or roof even when the
  // lighting normal follows a corrugation. Snap the horizontal tangent
  // before projecting kilometres of world position onto it. A raw
  // derivative normal would make both the windows and the ribs crawl.
  const p = positionWorld;
  const normal = normalWorldGeometry;
  const across = vec2(normal.z.negate(), normal.x);

  const axis = sign(across).mul(
    step(abs(across.yx).mul(Math.SQRT2 - 1), abs(across))
  );

  const tangent = axis.mul(mix(1, Math.SQRT1_2, abs(axis.x.mul(axis.y))));
  const alongWall = dot(p.xz, tangent);

  // Project each pixel step onto the profile before measuring it. A
  // step along a rib shouldn't soften the highlight across the rib.
  const dx = vec2(dot(dFdx(p.xz), tangent), dot(dFdy(p.xz), tangent))
    .length()
    .max(0.001);

  const distance = cameraPosition.distance(p);

  const finishWeight = float(1).sub(
    smoothstep(FINISH_FADE[0], FINISH_FADE[1], distance)
  );

  // One constant per face. Unpack after interpolation to keep the
  // same varying count and vertex stride as the old height alone.
  const profile = varying(extra.w).mul(65535).round();
  const face = profile.mod(256);

  const layoutWall = face
    .greaterThanEqual(LAYOUT_WALL)
    .and(face.lessThan(LAYOUT_WALL + 8));

  const insetPane = face.greaterThanEqual(244).and(face.lessThan(249));

  const tower = face
    .greaterThanEqual(TOWER_ROWS)
    .and(face.lessThan(TOWER_ROWS + 4));

  const postwar = face
    .greaterThanEqual(LATER_ROWS)
    .and(face.lessThan(LATER_ROWS + 16));

  const rows = select(postwar, face.sub(LATER_ROWS), face);
  const kind = floor(profile.div(256)).mod(4);
  const iron = floor(profile.div(1024)).mod(2);

  const style = floor(profile.div(2048))
    .mod(4)
    .add(select(postwar, 4, 0));

  const state = style.equal(FORM.state);
  const split = style.equal(FORM.split);
  const stucco = style.equal(FORM.stucco);
  const terrace = style.equal(FORM.terrace);
  const rise = floor(profile.div(8192)).mul(0.25);
  const sash = style.equal(STYLE.villa).or(style.equal(STYLE.bay));

  // Count storeys from the building's ground so hills don't tip them.
  const up = switchedOff("levelstoreys")
    ? aboveGround
    : select(
        face.greaterThanEqual(208),
        aboveGround,
        varying(extra.z.mul(ABOVE_GROUND.range).add(ABOVE_GROUND.min))
      );

  const dy = fwidth(up).max(0.001);

  // Keep downhill foundations blank below the surveyed window rows.
  const houseStorey = select(
    style.equal(STYLE.unknown),
    up,
    max(up.sub(rise), 0)
  ).div(select(postwar, 2.85, STOREY));

  const upright = float(1).sub(smoothstep(0.1, 0.25, abs(normal.y)));
  const finishes = !distant && !switchedOff("finishes");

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
  const laterVertex = vertexRows
    .greaterThanEqual(LATER_ROWS)
    .and(vertexRows.lessThan(LATER_ROWS + 16));

  const variant = floor(vertexProfile.div(2048)).mod(4);

  const spacing = select(
    laterVertex,
    select(
      variant.equal(0),
      3.35,
      select(variant.equal(1), 4.1, select(variant.equal(2), 3.1, 2.55))
    ),
    BAY
  );

  const ends = varying(
    select(
      towerVertex,
      vec4(towerUV, 0, 0),
      select(
        vertexRows.greaterThanEqual(208),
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
  );

  // At distance only night emission needs the baked rectangles. A miss
  // on a layout wall is solid cladding, never a second procedural grid.
  const opening =
    atlas &&
    wallOpening(
      atlas.map,
      layoutWall.and(
        distance.lessThan(FRAME_FADE[1]).or(windowLights.greaterThan(0))
      ),
      profile,
      ends
    );

  const code = opening ? select(layoutWall, opening.w, face) : face;
  const panel = opening ? select(layoutWall, opening.xyz, ends.xyz) : ends.xyz;
  const planned = code.greaterThanEqual(208).and(code.lessThan(224));
  const mapped = code.greaterThanEqual(254).or(planned).or(insetPane);
  const diagonal = axis.x.mul(axis.y);

  const storey = select(tower, ends.y, houseStorey);
  const level = select(mapped, 0, floor(storey));

  const bay = select(
    tower,
    ends.x,
    select(
      mapped,
      panel.z.round(),
      mix(
        dot(ends.xy, axis),
        select(diagonal.greaterThan(0), ends.z, ends.w).mul(axis.x),
        abs(diagonal)
      )
    )
  );

  const x = fract(bay);
  const y = fract(storey);
  // Diffuse grey, transmitted light, reflective glass and the whole
  // window including its frame. Keep the cladding off all four edges.
  const glass = !distant && !switchedOff("windows");
  const rooms = glass && !switchedOff("interiors") ? roomMap() : undefined;

  if (rooms) material.addEventListener("dispose", () => rooms.dispose());

  // Estimate office use from the façade. Cladding survives the atlas and
  // street mesh repack, whereas a mapped wall no longer carries row count.
  const roomFade = smoothstep(ROOM_FADE[0], ROOM_FADE[1], distance);

  const office = tower
    .or(kind.equal(CLADDING.panels))
    .or(face.greaterThanEqual(4).and(face.lessThan(LATER_ROWS)));

  // Repetition on large façades is visible from across the harbour.
  const near = distance.lessThan(select(tower, TOWER_FADE[1], FRAME_FADE[1]));

  const surface = Fn(() => {
    const result = vec4(albedo, 0, 0, 0).toVar();

    // Take derivatives before branching on distance and wall orientation.
    const w = dx.div(BAY).toVar();
    const h = dy.div(STOREY).toVar();
    // Narrow sash, paired sash in bay villas and broad bungalow windows.
    // Use the same opening for the reflected sky and the light behind it.
    const width = hash(seed.add(6037));

    // Vary rooms on the same wall. Narrow utility lights alternate
    // with picture windows and sliders. Never vary within one opening.
    const room = hash(floor(bay).add(seed.mul(123)).add(level.mul(71)));
    const small = room.lessThan(0.22);

    const entry = level
      .equal(0)
      .and(style.greaterThan(0))
      .and(room.greaterThan(0.87));

    const upper = level.greaterThan(0);

    const traditional = select(
      style.equal(STYLE.unknown),
      mix(HALF_WIDTH[0], HALF_WIDTH[1], width),
      select(
        style.equal(STYLE.villa),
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

    const half = select(entry, 0.15, select(postwar, later, traditional));
    const centre = select(postwar.and(entry.not()), mix(0.45, 0.55, room), 0.5);
    const left = centre.sub(half);
    const right = centre.add(half);

    const baseSill = select(
      sash,
      0.22,
      select(
        style.equal(STYLE.bungalow),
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
          terrace,
          select(upper, 0.17, 0.055),
          select(small, 0.44, select(state, 0.3, select(split, 0.22, 0.14)))
        ),
        baseSill
      )
    );

    const head = select(entry, 0.75, select(postwar, 0.8, HEAD));
    const pane = band(x, [left, right], w).mul(band(y, [sill, head], h));

    const resolved = float(1).sub(
      smoothstep(UNRESOLVED[0], UNRESOLVED[1], max(w, h))
    );

    const detail = float(1).sub(
      smoothstep(FRAME_FADE[0], FRAME_FADE[1], distance)
    );

    // At a rectangle edge the next pixel can be on the blank wall.
    // Limit that UV jump so filtering cannot light the outer frame.
    const footprint = fwidth(distant ? ends.xy : panel.xy).max(0.001);

    const uvWidth = (
      distant ? footprint : select(layoutWall, footprint.min(0.03), footprint)
    ).toVar();

    If(tower, () => {
      // Punched openings, ribbons, continuous fins and curtain wall.
      const pattern = code.sub(TOWER_ROWS);

      const margin = select(
        pattern.equal(0),
        0.2,
        select(pattern.equal(2), 0.18, 0.025)
      );

      const belt = select(pattern.lessThan(2), 0.19, 0.045);

      const clear = band(x, [margin, float(1).sub(margin)], uvWidth.x).mul(
        band(y, [belt, float(1).sub(belt)], uvWidth.y)
      );

      const fade = float(1).sub(
        smoothstep(TOWER_FADE[0], TOWER_FADE[1], distance)
      );

      const coverage = clear.mul(resolved);
      result.y.assign(coverage);

      if (glass) {
        const glassMask = coverage.mul(fade);
        result.w.assign(glassMask);
        result.z.assign(glassMask);
        result.x.assign(mix(result.x, mix(0.035, 0.088, y), glassMask));
      }
    })
      .ElseIf(mapped, () => {
        const u = panel.x;
        const v = panel.y;
        const door = rows.equal(255).or(code.equal(208)).or(code.equal(245));
        const opaque = door.or(insetPane.and(code.notEqual(244)));

        // The distant pool only receives tiles beyond the frame fade.
        // Keep the same lit opening without shading its bars and trim.
        if (distant) {
          result.y.assign(select(opaque, 0, resolved));

          return;
        }

        const inset = band(u, [0.05, 0.95], uvWidth.x).mul(
          band(v, [0.04, 0.96], uvWidth.y)
        );

        const mullion = band(u, [0.48, 0.52], uvWidth.x).mul(ends.w);
        const rail = band(v, [0.48, 0.52], uvWidth.y).mul(select(sash, 1, 0));
        const grid = code.sub(208);
        const panes = grid.mod(4).max(1);
        const crossbar = floor(grid.div(4));

        const barAt = select(
          crossbar.equal(1),
          0.5,
          select(crossbar.equal(2), 0.74, 0.78)
        );

        const bars = band(
          fract(u.mul(panes)),
          [0.018, 0.982],
          uvWidth.x.mul(panes)
        );

        const horizontal = band(v.sub(barAt), [-0.013, 0.013], uvWidth.y).mul(
          select(crossbar.equal(0), 0, 1)
        );

        const painted = band(u, [0.033, 0.967], uvWidth.x)
          .mul(band(v, [0.034, 0.966], uvWidth.y))
          .mul(bars)
          .mul(float(1).sub(horizontal));

        const clear = select(
          insetPane,
          select(code.equal(244), 1, 0),
          select(planned, painted, inset.mul(float(1).sub(max(mullion, rail))))
        );

        result.y.assign(select(opaque, 0, mix(1, clear, detail)).mul(resolved));

        if (glass) {
          const shade = select(
            door,
            mix(0.32, 0.065, inset),
            mix(0.36, mix(0.032, 0.079, v), clear)
          );

          result.w.assign(detail);

          const joinery = select(
            code.equal(244),
            mix(0.032, 0.079, v),
            select(
              code.equal(245),
              0.07,
              select(code.equal(246), 0.36, select(code.equal(247), 0.16, 0.28))
            )
          );

          result.x.assign(
            mix(result.x, select(insetPane, joinery, shade), detail)
          );
          result.z.assign(select(door, 0, clear.mul(detail)));
        }
      })
      .ElseIf(
        windowless
          .lessThan(0.5)
          .and(rows.greaterThan(0))
          .and(layoutWall.not())
          .and(upright.greaterThan(0))
          .and(near.or(windowLights.greaterThan(0))),
        () => {
          const fits = step(level.add(1), rows).mul(
            smoothstep(0.2, 0.85, aboveGround)
          );

          const opening = pane.mul(fits).mul(resolved).mul(upright);
          result.y.assign(select(entry, 0, opening));

          if (glass) {
            If(near, () => {
              // State-house casements have three lights. Wide aluminium
              // sliders have a fixed side pane. Plaster-era frames are dark.
              const thirds = state
                .or(style.equal(STYLE.bungalow))
                .and(small.not());

              const offset = select(
                thirds,
                half.div(3),
                select(split, half.mul(0.4), 0)
              );

              const bar = (at: Node<"float">) =>
                band(x, [at.sub(0.011), at.add(0.011)], w);

              const mullion = max(
                bar(centre.sub(offset)),
                bar(centre.add(offset)).mul(select(thirds, 1, 0))
              ).mul(step(0.26, half));

              const rail = select(sash, 0.525, 0.68);

              const transom = band(y, [rail, rail.add(0.02)], h).mul(
                select(
                  postwar,
                  select(state, 1, 0),
                  select(style.equal(STYLE.unknown), step(sill, 0.29), 1)
                )
              );

              const inner = band(x, [left.add(0.022), right.sub(0.022)], w)
                .mul(band(y, [sill.add(0.026), head.sub(0.022)], h))
                .mul(float(1).sub(max(mullion, transom)));

              const blind = step(
                0.72,
                hash(floor(bay).add(1e5).add(seed.mul(37)).add(level))
              )
                .mul(smoothstep(0.55, 0.57, y))
                .mul(rooms ? roomFade : 1);

              const clear = inner.mul(mix(1, 0.12, blind));

              const shade = mix(
                select(stucco.or(terrace), 0.055, 0.36),
                select(entry, 0.072, mix(0.032, 0.079, y).add(blind.mul(0.13))),
                inner
              );

              result.w.assign(opening.mul(detail));
              result.x.assign(mix(result.x, shade, result.w));
              result.y.mulAssign(mix(1, clear, detail));
              result.z.assign(select(entry, 0, opening.mul(clear).mul(detail)));
            });
          }
        }
      );

    return result;
  })();

  // With no visible glass or cladding, the only remaining consumer of
  // the window layout is the uniform lighting branch below. Daylight
  // and opaque shadow draws can use the plain wall and roof albedo.
  material.colorNode = vec3(distant ? albedo : surface.x);

  if (finishes) {
    material.normalNode = Fn(() => {
      const n = normalViewGeometry.toVar();
      const width = dx.toVar();
      const height = dy.toVar();

      If(distance.lessThan(FINISH_FADE[1]), () => {
        const tilt = vec2(0).toVar();

        If(upright.greaterThan(0).and(tower.not()), () => {
          const profile = cladding(seed, kind, alongWall, up, width, height);

          tilt.assign(profile.mul(upright).mul(float(1).sub(surface.w)));
        }).ElseIf(
          normal.y
            .greaterThan(0.6)
            .and(normal.y.lessThan(0.995))
            .and(iron.greaterThan(0)),
          () => {
            tilt.x.assign(ironSlope(alongWall, width));
          }
        );

        // The snapped profile direction can be slightly off the ridge.
        // Project the tilt onto the actual face before lighting it.
        const offset = vec3(
          tangent.x.mul(tilt.x),
          tilt.y,
          tangent.y.mul(tilt.x)
        );

        const slope = offset.sub(normal.mul(dot(offset, normal)));
        n.assign(
          normal
            .add(slope.mul(finishWeight))
            .transformNormalByViewMatrix(cameraViewMatrix)
        );
      });

      return n;
    })();
  }

  if (glass) material.roughnessNode = mix(WALL_ROUGHNESS, 0.28, surface.z);

  // Busier at street level: shops, lobbies, front rooms.
  const street = mix(STREET_BUSIER, 1, step(0.5, abs(level)));
  // Landmarks keep theirs on late.
  const hero = floodlights.lookup(p);
  // And venues while something's on in them (events/glow.ts).
  const venue = venues.lookup(p);

  const share = max(
    max(windowShare(seed, street), min(hero.windows.mul(street), 1)),
    venue.windows
  );

  // Hash whole bays and storeys. Count floors below the building's
  // ground (downhill on a slope) from 100, apart from the rest.
  const counted = select(level.lessThan(0), level.negate().add(99), level);
  const row = hash(seed.mul(128).add(counted)).mul(1e6);

  const id = hash(floor(bay).add(1e5).add(row));
  const lit = step(id, share.mul(windowLights));

  const windows = WINDOW_LIGHT.mul(mix(0.4, 1.2, hash(id.mul(1e6).add(7))))
    .mul(lit)
    .mul(surface.y);

  const lampBay = dot(p.xz, across)
    .div(max(across.length(), 1e-4))
    .div(LAMP_SPACING);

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
  const along = lampBay.mul(LAMP_SPACING / UPLIGHT_SPACING);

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
    const transmission = float(1).toVar();

    // The same luminance cube as the vehicles, with explicit mip level
    // for a sample inside a non-uniform branch. Keep it out of shadowing.
    if (glass) {
      If(surface.z.greaterThan(0).and(windowLights.lessThan(1)), () => {
        // Use the flat pane normal so sampling the sky never evaluates
        // the cladding profile a second time on glass.
        const reflection = positionViewDirection
          .negate()
          .reflect(normalViewGeometry)
          .transformDirection(cameraWorldMatrix);

        const sky = rendererNode(
          (renderer) =>
            cubeTexture(vehicleSkyFor(renderer).texture, reflection, float(1)).r
        );

        const grazing = float(1)
          .sub(normalViewGeometry.dot(positionViewDirection).saturate())
          .pow(4);

        const strength = mix(0.16, 0.42, grazing)
          .mul(surface.z)
          .mul(float(1).sub(windowLights));

        emitted.assign(vec3(sky.mul(SKY_RANGE).mul(strength)));
      });
    }

    if (rooms) {
      const pixel = max(dx, dy).toVar();
      If(distance.lessThan(ROOM_FADE[1]).and(surface.z.greaterThan(0)), () => {
        const uv = select(
          mapped,
          panel.xy,
          select(tower, vec2(x, y), vec2(float(1).sub(x), y))
        );

        // Follow civil twilight, then the local occupancy curve as the
        // last rooms settle for the night. No per-window clock updates.
        const late = float(1).sub(smoothstep(0.07, 0.22, windowsLit));
        const privacy = windowLights.mul(mix(0.75, 1, late));
        const shade = interior(rooms, uv, id, office, privacy, pixel).toVar();
        const weight = float(1).sub(roomFade);
        // Reflected daylight over dim rooms. Keep unoccupied rooms dark
        // at night and fade to the city's near-white lights at distance.
        emitted.addAssign(
          vec3(
            shade
              .mul(0.065)
              .mul(surface.z)
              .mul(weight)
              .mul(float(1).sub(windowLights))
          )
        );
        transmission.assign(mix(1, shade.mul(1.28), weight));
      });
    }

    If(windowLights.greaterThan(0), () => {
      emitted.addAssign(
        mix(
          rooms ? windows.mul(transmission) : windows,
          lamps.mul(upright),
          windowless
        )
          .mul(WINDOW_BRIGHTNESS)
          .add(
            WARM.mul(albedo)
              .mul(flood)
              .mul(smoothstep(0, 0.2, windowLights))
          )
      );
    });

    return distant ? emitted : emitted.add(spill());
  })();

  // The sky's light less what the buildings and the ground around a point
  // shut off, by the last frame's depth (../ao.ts).
  if (AO) material.aoNode = skySeenAt(positionWorld);

  // And that alone, to look at (?aoshow).
  if (AO_SHOWN) {
    material.colorNode = vec3(0);
    material.emissiveNode = vec3(skySeenAt(positionWorld).mul(0.04));
  }

  return material;
}
