import { city } from "../../../city";
import {
  Box3,
  Camera,
  Frustum,
  Matrix4,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  Texture,
  TextureLoader,
} from "three/webgpu";
import {
  abs,
  clamp,
  float,
  floor,
  Fn,
  fwidth,
  If,
  max,
  min,
  mix,
  sin,
  smoothstep,
  step,
  texture,
  vec2,
  vec4,
} from "three/tsl";
import type { DrawNode } from "../terrain/quadtree";
import type { TerrainManifest } from "../terrain/manifest";
import { mottle } from "../terrain/mottle";

// Wellington Airport's runway, taxiways and aprons, painted into the terrain.
// The runway's markings are drawn from its geometry, so they stay sharp up
// close; taxiways and aprons come from textures baked by
// scripts/airport/build_airfield.mjs.

const AIRFIELD_URL = city.airfield?.path;

/** Albedos, in the scene's greys. */
const ASPHALT = 0.075;
const CONCRETE = 0.2;
const RUBBER = 0.035;
const PAINT = 0.5;

/** Taxiway yellow, as a grey. */
const TAXI_PAINT = 0.3;

/** Mowing stripes across the grass, metres per pair, and their contrast. */
const MOWING = 18;
const MOWING_CONTRAST = 0.07;

// Runway markings, ICAO Annex 14, in metres from the threshold (t) and from
// the centreline (s), across the runway.
const THRESHOLD_STRIPES = { from: 6, length: 30 };

/** Stripes stop this far short of the runway's edge. */
const THRESHOLD_EDGE_CLEAR = 3;
const THRESHOLD_BAR = 1.8;
const DESIGNATOR = { from: 48, height: 9, width: 7.5 };
const TOUCHDOWN_STRIPE = { length: 22.5, width: 1.8, gap: 1.5 };
const CENTRELINE = { from: 69, dash: 30, gap: 20, width: 0.45 };
const SIDE_STRIPE = 0.9;

/** Arrows down the displaced part of the runway, pointing to the threshold. */
const ARROW = { tip: 12, head: 10, headWidth: 5, shaft: 20, spacing: 50 };

/** Chevrons on the stopways. */
const CHEVRON = { spacing: 15, width: 1 };
const TAXI_LINE = 0.15;

export interface AirfieldMaps {
  /** Taxiway markings (see AIRFIELD_TEXTURES). */
  lines: Texture;
  /** Paving, grass and concrete. */
  ground: Texture;
  /** Runway numbers in threshold order, left then right. */
  designators: Texture;
  /** World x/z of the textures' north-west corner, and their extent. */
  bounds: [number, number, number, number];
  /** World x/z of the runway's south end. */
  runwayStart: [number, number];
}

function loadTexture(name: string, mipmaps = true) {
  const map = new TextureLoader().load(`${AIRFIELD_URL}/${name}`);
  map.colorSpace = NoColorSpace;
  map.flipY = false;
  map.generateMipmaps = mipmaps;
  map.minFilter = mipmaps ? LinearMipmapLinearFilter : LinearFilter;
  map.magFilter = LinearFilter;
  map.anisotropy = 8;

  return map;
}

function airport() {
  if (!city.airfield) throw new Error("Missing airfield metadata");

  return city.airfield;
}

export function createAirfieldMaps(manifest: TerrainManifest): AirfieldMaps {
  const { runway: RUNWAY, textures } = airport();
  const [west, south, east, north] = textures.bounds;
  const [originE, originN] = manifest.origin;

  return {
    lines: loadTexture("lines.png"),
    ground: loadTexture("ground.png"),
    designators: loadTexture("designators.png"),
    bounds: [west - originE, -(north - originN), east - west, north - south],
    runwayStart: [RUNWAY.start[0] - originE, -(RUNWAY.start[1] - originN)],
  };
}

// The bake already pads the aerodrome by 16 m and includes both
// stopways. Allow another 32 m for filtered edges at grazing angles.
const MARGIN = 32;

const aerodrome = new Box3();
const frustum = new Frustum();
const viewProjection = new Matrix4();

/**
 * Move patches touching the padded airfield into their own draw. The rest
 * can use a smaller shader without any runway textures or marking maths.
 * Keep the order within each batch and reuse both arrays across frames.
 */
export function splitAirfield(
  bounds: AirfieldMaps["bounds"],
  camera: Camera,
  ground: DrawNode[],
  airport: DrawNode[]
) {
  airport.length = 0;
  const [x0, z0, width, height] = bounds;

  aerodrome.min.set(x0 - MARGIN, -100, z0 - MARGIN);
  aerodrome.max.set(x0 + width + MARGIN, 200, z0 + height + MARGIN);
  // From matrixWorld, which the controls have just set; matrixWorldInverse
  // is last frame's until the render.
  viewProjection
    .copy(camera.matrixWorld)
    .invert()
    .premultiply(camera.projectionMatrix);
  frustum.setFromProjectionMatrix(viewProjection, camera.coordinateSystem);

  if (!frustum.intersectsBox(aerodrome)) return;

  const { min, max } = aerodrome;
  let kept = 0;

  for (const patch of ground) {
    const { originX, originZ, size } = patch;

    if (
      originX <= max.x &&
      originZ <= max.z &&
      originX + size >= min.x &&
      originZ + size >= min.z
    ) {
      airport.push(patch);
    } else {
      ground[kept++] = patch;
    }
  }

  ground.length = kept;
}

export function disposeAirfieldMaps(maps: AirfieldMaps) {
  maps.lines.dispose();
  maps.ground.dispose();
  maps.designators.dispose();
}

// --- Filtered shapes: coverage of the pixel's footprint, so thin lines fade
// rather than shimmer. `w` is the footprint's width in the same units. ---

/** Share of [x - w/2, x + w/2] inside [lo, hi]. */
function box(x, lo, hi, w) {
  const h = w.mul(0.5);

  return max(min(x.add(h), hi).sub(max(x.sub(h), lo)), 0).div(w);
}

/**
 * `count` stripes over [lo, hi] of each period from x = 0. Integrates the
 * pattern across the footprint, so it greys out evenly in the distance.
 */
function stripes(x, period: number, lo: number, hi: number, count: number, w) {
  const integral = (v) => {
    const c = clamp(v, 0, period * count);
    const k = floor(c.div(period));

    return k.mul(hi - lo).add(clamp(c.sub(k.mul(period)).sub(lo), 0, hi - lo));
  };

  const h = w.mul(0.5);

  return integral(x.add(h))
    .sub(integral(x.sub(h)))
    .div(w);
}

/** A line along a distance field, at least a pixel wide but no brighter. */
function line(distance, halfWidth: number) {
  const w = max(fwidth(distance), 0.0001);
  const drawn = max(float(halfWidth), w.mul(0.5));
  const cover = clamp(drawn.sub(distance).div(w).add(0.5), 0, 1);

  return cover.mul(float(halfWidth).div(drawn));
}

/**
 * One end's markings. `t` runs from its threshold down the runway, `s` to
 * the right of a pilot landing there; `wt`, `ws` are their footprints. All
 * settled: what's about the threshold and what's further down are each
 * worked out only for the pixels that reach them.
 */
function endMarkings({ t, s, wt, ws, cell }, designators: Texture) {
  const {
    runway: RUNWAY,
    markings: { thresholdPairs, aiming: AIMING_POINT, touchdown: TOUCHDOWN },
  } = airport();

  const side = abs(s).toVar();
  const halfWidth = RUNWAY.width / 2;
  const painted = float(0).toVar();

  // The number, upright to a pilot on the approach.
  const top = DESIGNATOR.from + DESIGNATOR.height;

  If(t.sub(wt).lessThan(top + 1), () => {
    const unit = (halfWidth - THRESHOLD_EDGE_CLEAR) / (thresholdPairs * 2);

    const threshold = box(
      t,
      THRESHOLD_STRIPES.from,
      THRESHOLD_STRIPES.from + THRESHOLD_STRIPES.length,
      wt
    ).mul(stripes(side, unit * 2, unit, unit * 2, thresholdPairs, ws));

    const bar = box(t, -THRESHOLD_BAR, 0, wt).mul(
      box(side, 0, halfWidth - SIDE_STRIPE, ws)
    );

    const u = s.div(DESIGNATOR.width).add(0.5);
    const v = float(top).sub(t).div(DESIGNATOR.height);
    const inCell = box(u, 0, 1, float(0.001)).mul(box(v, 0, 1, float(0.001)));

    const number = texture(designators, vec2(u.add(cell).mul(0.5), v)).r.mul(
      inCell
    );

    painted.assign(max(max(threshold, bar), number));
  });

  If(t.sub(wt).lessThan(0), () => {
    // Arrows down the displaced length, each a shaft and a head.
    const first = RUNWAY.thresholds[0];
    const second = RUNWAY.length - RUNWAY.thresholds[1];
    let arrows: any = float(0);

    for (
      let tip = -ARROW.tip;
      tip - ARROW.head - ARROW.shaft > -Math.max(first, second);
      tip -= ARROW.spacing
    ) {
      const back = tip - ARROW.head;

      const headHalf = float(tip)
        .sub(t)
        .div(ARROW.head)
        .mul(ARROW.headWidth / 2);

      const head = box(t, back, tip, wt).mul(
        clamp(headHalf.sub(side).div(ws).add(0.5), 0, 1)
      );

      const shaft = box(t, back - ARROW.shaft, back, wt).mul(
        box(s, -CENTRELINE.width, CENTRELINE.width, ws)
      );

      const start = back - ARROW.shaft;

      if (start > -Math.min(first, second)) {
        arrows = arrows.add(head).add(shaft);
      } else {
        const longer = second > first ? cell : float(1).sub(cell);

        arrows = arrows.add(head.add(shaft).mul(longer));
      }
    }

    painted.assign(max(painted, arrows));
  });

  const { length, width, gap } = TOUCHDOWN_STRIPE;
  const firstDown = Math.min(AIMING_POINT.from, ...TOUCHDOWN.map(([t]) => t));

  const lastDown = Math.max(
    AIMING_POINT.from + AIMING_POINT.length,
    ...TOUCHDOWN.map(([t]) => t + length)
  );

  If(t.add(wt).greaterThan(firstDown).and(t.sub(wt).lessThan(lastDown)), () => {
    const aiming = box(
      t,
      AIMING_POINT.from,
      AIMING_POINT.from + AIMING_POINT.length,
      wt
    ).mul(
      box(side, AIMING_POINT.inner, AIMING_POINT.inner + AIMING_POINT.width, ws)
    );

    let touchdown: any = float(0);

    for (const [from, count] of TOUCHDOWN) {
      touchdown = touchdown.add(
        box(t, from, from + length, wt).mul(
          stripes(
            side.sub(AIMING_POINT.inner),
            width + gap,
            0,
            width,
            count,
            ws
          )
        )
      );
    }

    painted.assign(max(painted, max(aiming, touchdown)));
  });

  return painted;
}

/**
 * The airfield at world x/z `world`: how much of it is within the aerodrome
 * (grass, unless paved), how much is paved, the paving's albedo with its
 * markings, and a tone for the grass (mowing stripes).
 *
 * In branches, each for the pixels it shows on: it was 1.9 ms of a frame at
 * the runway (M1, 2880 × 1408) with every pixel of the patches it's on, out
 * to the hills behind, working out the runway's paint.
 */
export function shadeAirfield(
  maps: AirfieldMaps,
  { world, tone }: { world: any; tone: Texture }
) {
  const [x0, z0, width, height] = maps.bounds;
  const { runway: RUNWAY, textures } = airport();
  const { lineRange, paveRange, holdingDepth } = textures;
  const [ax, an] = RUNWAY.axis;
  const halfWidth = RUNWAY.width / 2;
  const [stopSouth, stopNorth] = RUNWAY.stopway;

  /** The runway's paving and paint; `a` along it and `c` across, settled. */
  const paintRunway = ({ a, c, wa, wc, runway, albedo }) => {
    // Tyre rubber where wheels touch down, in streaks along the runway.
    const streaks = mottle(tone, vec2(c.div(5), a.div(170)));

    const touchdownZone = (t) =>
      smoothstep(60, 250, t).mul(smoothstep(950, 400, t));

    const tracks = smoothstep(9, 2, abs(c))
      .mul(
        max(
          touchdownZone(a.sub(RUNWAY.thresholds[0])),
          touchdownZone(float(RUNWAY.thresholds[1]).sub(a))
        )
      )
      .toVar();

    const rubbed = mix(
      albedo,
      float(RUBBER),
      tracks
        .mul(smoothstep(0.3, 0.7, streaks))
        .mul(runway)
        .mul(0.85)
    );

    // Runway paint.
    const sideStripes = box(a, 0, RUNWAY.length, wa).mul(
      box(abs(c), halfWidth - SIDE_STRIPE, halfWidth, wc)
    );

    // Whole dashes, centred between the numbers.
    const period = CENTRELINE.dash + CENTRELINE.gap;

    const span =
      RUNWAY.thresholds[1] - RUNWAY.thresholds[0] - 2 * CENTRELINE.from;

    const dashes = Math.floor((span + CENTRELINE.gap) / period);

    const firstDash =
      RUNWAY.thresholds[0] +
      CENTRELINE.from +
      (span - (dashes * period - CENTRELINE.gap)) / 2;

    const centreline = box(
      c,
      -CENTRELINE.width / 2,
      CENTRELINE.width / 2,
      wc
    ).mul(stripes(a.sub(firstDash), period, 0, CENTRELINE.dash, dashes, wa));

    // Fold at the midpoint and face the markings towards each approach.
    const first = a.sub(RUNWAY.thresholds[0]);
    const second = float(RUNWAY.thresholds[1]).sub(a);
    const cell = step(second, first).toVar();

    const ends = endMarkings(
      {
        t: min(first, second).toVar(),
        s: mix(c, c.negate(), cell).toVar(),
        wt: wa,
        ws: wc,
        cell,
      },
      maps.designators
    );

    // Worn where the tyres run.
    const paint = max(max(sideStripes, centreline), ends).mul(
      float(1).sub(tracks.mul(0.4))
    );

    albedo.assign(mix(rubbed, float(PAINT), clamp(paint, 0, 1).mul(runway)));

    // Chevrons on the stopways, pointing at the runway.
    const beyond = max(a.negate(), a.sub(RUNWAY.length));

    const chevrons = stripes(
      beyond.sub(abs(c).mul(0.5)).add(CHEVRON.spacing * 4),
      CHEVRON.spacing,
      0,
      CHEVRON.width,
      8,
      max(wa, wc)
    ).mul(smoothstep(0, 0.5, beyond));

    return chevrons.mul(runway);
  };

  const shaded = Fn(() => {
    // Off the field, unless it's found to be on it.
    const out = vec4(0, 0, 0, 1).toVar();
    const uv = world.sub(vec2(x0, z0)).div(vec2(width, height)).toVar();

    // Runway frame: along from the reference end, across positive to the
    // right. The slopes across the screen are taken out here, where every
    // pixel of a quad has them.
    const offset = world.sub(vec2(...maps.runwayStart));
    const a = offset.x.mul(ax).sub(offset.y.mul(an)).toVar();
    const c = offset.x.mul(an).add(offset.y.mul(ax)).toVar();
    const wa = max(fwidth(a), 0.0001).toVar();
    const wc = max(fwidth(c), 0.0001).toVar();

    // The maps have a margin of nothing round them.
    const within = max(abs(uv.x.sub(0.5)), abs(uv.y.sub(0.5)));

    If(within.lessThan(0.5), () => {
      const ground = texture(maps.ground, uv).toVar();

      const runway = box(a, -stopSouth, RUNWAY.length + stopNorth, wa)
        .mul(box(c, -halfWidth, halfWidth, wc))
        .toVar();

      const depth = ground.r
        .sub(0.5)
        .mul(2 * paveRange)
        .toVar();

      const taxi = clamp(
        depth.div(max(fwidth(depth), 0.0001)).add(0.5),
        0,
        1
      ).toVar();

      const paved = max(runway, taxi).toVar();
      const albedo = float(0).toVar();

      If(paved.greaterThan(0), () => {
        // Asphalt, concrete aprons, weathered in patches.
        const weathering = mottle(tone, world.div(61));

        albedo.assign(
          mix(ASPHALT, CONCRETE, ground.b.mul(float(1).sub(runway))).mul(
            mix(0.8, 1.25, weathering)
          )
        );

        const marks = float(0).toVar();

        If(runway.greaterThan(0), () => {
          marks.assign(paintRunway({ a, c, wa, wc, runway, albedo }));
        });

        // Taxiway centrelines and runway-holding bars, off the runway.
        If(taxi.mul(runway.oneMinus()).greaterThan(0), () => {
          const lines = texture(maps.lines, uv).toVar();

          const toLine = lines.rg
            .sub(0.5)
            .mul(2 * lineRange)
            .length();

          const taxiMarks = max(
            line(toLine, TAXI_LINE / 2),
            line(lines.b.mul(lineRange), holdingDepth / 2)
          ).mul(taxi);

          marks.assign(max(marks, taxiMarks.mul(runway.oneMinus())));
        });

        albedo.assign(mix(albedo, float(TAXI_PAINT), marks));
      });

      // Mowing stripes, parallel to the runway, fading before they'd alias.
      const mowing = sin(c.mul((2 * Math.PI) / MOWING))
        .mul(MOWING_CONTRAST)
        .mul(smoothstep(MOWING / 4, MOWING / 12, wc))
        .add(1);

      out.assign(vec4(max(ground.g, runway), paved, albedo, mowing));
    });

    return out;
  })().toVar();

  return {
    field: shaded.x,
    paved: shaded.y,
    albedo: shaded.z,
    mowing: shaded.w,
  };
}
