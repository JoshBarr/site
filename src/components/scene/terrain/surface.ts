import { DataTexture, Texture, Vector4 } from "three/webgpu";
import {
  clamp,
  Fn,
  If,
  float,
  fwidth,
  length,
  max,
  mix,
  normalize,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { AirfieldMaps, shadeAirfield } from "../airport/surface";
import { type createTurfMap, TURF_SPAN } from "../grass/turfMap";
import {
  GRASS_PERIOD,
  GRASS_SKY,
  GRASS_SLOPE,
  GRASS_TONE,
} from "./grassDetail";
import { mottle } from "./mottle";
import { wateredTone, yardAt, type Yards } from "./yards";

// Ground cover for the terrain, in greys: what grows there from the land
// cover map, its texture from a tiling detail map, ridges lit and gullies
// shaded from the tiles' relief channel, streets from their road rows, and
// the airport's paving.

/** Must match SLOPE_SCALE in detailWorker. */
const DETAIL_SLOPE_SCALE = 4;
export const DETAIL_SIZE = 256;

/** The long grass's picture, texels a side: a blade's two across. */
export const GRASS_SIZE = 512;

/** Metres per repeat of the detail map for shrubs; trees are larger. */
const SHRUB_PERIOD = 80;
const TREE_PERIOD = 190;

/** Crown heights the bumps are lit as, in metres. */
const SHRUB_HEIGHT = 1.5;
const TREE_HEIGHT = 5;

/** Litter on the bush floor, metres per repeat: drifts of it, and leaves
 * on a turned grid. How high the drifts are lit as, in metres. */
const DRIFT_PERIOD = 13;
const LEAF_PERIOD = 3.7;
const DRIFT_HEIGHT = 0.12;

/** How much fine detail remains on a mown field between short blades. */
const LAWN = 0.57;

const PATCH_PERIOD = 47;

/** The thatch under real tufts: a flat tone, in their shade. */
const THATCH_TONE = 0.5;
const THATCH_SKY = 0.6;

/** Past here, m, no ground has blades of grass, a lawn or thatch to show. */
export const CLOSE_UP = 900;

/** Drawn this close, m, and gone by the second: past there it's one tone. */
const GRASS_SEEN = [350, CLOSE_UP] as const;

/** The level of the land cover map that's a few streets to a texel, and the
 * share of it built on between a paddock left long and a mown park. */
const ROUND_ABOUT = 4;
const MOWN = [0.12, 0.45] as const;

/** Metres up a bank between the tracks stock leave along it. */
const TERRACE = 1.3;

/** Albedos. Dense vegetation is dark; grass, rock and sand are paler. */
const GRASS = 0.15;
const SCRUB = 0.06;
const FOREST = 0.04;

/** Litter in the shade of what's over it, a little under the clumps' own. */
const FLOOR = 0.008;
const URBAN = 0.1;
const ROCK = 0.2;
const SAND = 0.26;
const ASPHALT = 0.065;
const CONCRETE = 0.2;

/** Footpath beside town streets, metres. */
const FOOTPATH = 1.8;

/** Roofs range from black iron to white membrane around this. */
const ROOF = 0.12;

export interface SurfaceMaps {
  /** Forest, scrub and urban fractions (R, G, B). */
  landcover: Texture;
  /** Land cover extent in world x/z: (west, north, width, height). */
  landcoverBounds: ReturnType<typeof createLandcoverBounds>;
  /** From detailWorker. */
  detail: DataTexture;
  /** Its blotches (the alpha) alone, in red, filtered plainly; or `detail`
   * again, in a shader with no room for both (mottle.ts). */
  tone: DataTexture;
  /** Long grass from above (grassDetail.ts). */
  sward: DataTexture;
  turf?: ReturnType<typeof createTurfMap>;
  yards?: Yards;
  airfield?: AirfieldMaps;
}

export function createLandcoverBounds() {
  return uniform(new Vector4(0, 0, 1, 1));
}

/** Slope of the detail map's canopy, in metres per metre, at a scale. */
function canopySlope(sample, period: number, height: number) {
  const perMetre = (DETAIL_SIZE / period / DETAIL_SLOPE_SCALE) * height;

  return sample.gb.sub(0.5).mul(perMetre);
}

/**
 * What grows at world x/z, from the maps alone: no slopes across the screen,
 * so a compute shader can ask it for what stands on the ground (../grass).
 * `open` is 0 on the aerodrome; the rest are as shadeSurface's.
 */
export function landCover(
  {
    landcover,
    landcoverBounds,
    tone,
  }: Pick<SurfaceMaps, "landcover" | "landcoverBounds" | "tone">,
  { world, height, normal, relief, open }
) {
  // Blotches at two scales: break up edges and vary the tone. Each blends
  // two samples at unrelated scales and angles so the tiling doesn't show.
  const blotches = (period: number) =>
    mottle(tone, world.div(period))
      .add(mottle(tone, vec2(world.y, world.x.negate()).div(period * 1.618)))
      .mul(0.5);

  const broad = blotches(SHRUB_PERIOD * 7.3);
  const fine = blotches(SHRUB_PERIOD * 1.37);

  // Land cover, with its edges wobbled so they don't read as map polygons.
  const wobble = vec2(broad, fine).sub(0.5).mul(70);

  const uv = world.add(wobble).sub(landcoverBounds.xy).div(landcoverBounds.zw);

  const cover = texture(landcover, uv).rgb;

  // Fade out at the map's edge rather than stopping on a line.
  const inside = smoothstep(0, 0.03, uv.x)
    .mul(smoothstep(1, 0.97, uv.x))
    .mul(smoothstep(0, 0.03, uv.y))
    .mul(smoothstep(1, 0.97, uv.y));

  const sharpen = (v) =>
    smoothstep(0.3, 0.7, v.add(fine.sub(0.5).mul(0.5))).mul(inside);

  const forest = sharpen(cover.r).mul(open);
  const urban = sharpen(cover.b).mul(open);
  // Scrub fills gullies wherever the map says nothing else.
  const gullies = smoothstep(0.42, 0.3, relief.add(broad.sub(0.5).mul(0.15)));

  const scrub = max(
    sharpen(cover.g),
    gullies.mul(float(1).sub(urban)).mul(float(1).sub(forest)).mul(0.8)
  ).mul(open);

  // Bare where it's steep, unless something grows there.
  const steep = smoothstep(0.78, 0.6, normal.y)
    .mul(float(1).sub(urban))
    .mul(float(1).sub(forest));

  const shore = smoothstep(1.5, 0.5, height).mul(float(1).sub(urban));

  return { broad, fine, uv, forest, urban, scrub, steep, shore };
}

/** How long the grass is let grow, 0..1: parks among houses are mown, where
 * paddocks aren't, nor steep banks. */
export function grassLength(landcover: Texture, uv, normal) {
  const built = texture(landcover, uv).level(float(ROUND_ABOUT)).b;

  return max(
    smoothstep(MOWN[1], MOWN[0], built),
    smoothstep(0.92, 0.84, normal.y)
  );
}

/** Patches of ranker and thinner growth, about 0.5. */
export const growth = (tone: Texture, world) =>
  mottle(tone, world.div(PATCH_PERIOD));

/** What the grass's tone is multiplied by for it. */
export const growthTone = (patches) => mix(0.7, 1.3, patches);

/** Open ground's albedo: grass, with scrub over it. A `lawn`'s (0..1) all
 * sown and cut alike, so it's blotched less. */
export function openGround({ broad, fine, scrub }, shrubs, lawn) {
  const grass = float(GRASS).mul(
    mix(
      mix(0.82, 1.12, broad).mul(mix(0.78, 1.22, smoothstep(0.36, 0.64, fine))),
      mix(0.9, 1.1, fine),
      lawn.mul(0.8)
    )
  );

  return mix(
    grass,
    float(SCRUB)
      .mul(mix(0.55, 1.2, shrubs.r))
      .mul(mix(0.8, 1.2, fine)),
    scrub
  );
}

/** Ridges catch the light; gullies sit in shade. */
export const reliefTone = (relief) => mix(0.45, 1.5, clamp(relief, 0, 1));

/** Where shrubs' crowns are looked up. */
export const shrubMap = (detail: Texture, world) =>
  texture(detail, world.div(SHRUB_PERIOD));

/**
 * Colour, normal and ambient occlusion for ground at world x/z `world`.
 * `height` is in metres (unscaled), `normal` the world-space terrain normal,
 * `relief` 0..1 with 0.5 for level ground, `building` 0..1 cover by
 * building footprints, `kerb` metres from the nearest street's kerb
 * (negative on it) and `cell` the metres between the tile's samples.
 *
 * `close` is what's only seen from close by, left out of a shader for ground
 * that's all past CLOSE_UP and the bush's litter: `floor` how far forest is
 * its floor (1) or its canopy (0), `away` metres from the eye, and `thatch`
 * how far long grass is what's under it (1).
 */
export function shadeSurface(
  {
    landcover,
    landcoverBounds,
    detail,
    tone,
    sward,
    airfield,
    turf,
    yards,
  }: SurfaceMaps,
  { world, height, normal, relief, building, kerb, cell, close }
) {
  // The aerodrome is grass and paving, whatever the land cover map says.
  const airport = airfield
    ? shadeAirfield(airfield, { world, tone })
    : { field: float(0), paved: float(0), albedo: float(0), mowing: float(1) };

  const open = float(1).sub(airport.field);

  const {
    broad,
    fine,
    uv,
    forest: trees,
    urban: town,
    scrub: shrubby,
    steep: bare,
    shore: beach,
  } = landCover(
    { landcover, landcoverBounds, tone },
    { world, height, normal, relief, open }
  );

  // The city's squares, yards and lawns go over all of that.
  const yard = yards
    ? yardAt(yards, world)
    : {
        tone: float(URBAN),
        hard: float(0),
        lawn: float(0),
        watered: float(0),
      };

  const wild = float(1).sub(yard.hard).sub(yard.lawn);
  const forest = trees.mul(wild);
  const scrub = shrubby.mul(wild);
  const steep = bare.mul(yard.hard.oneMinus());
  const shore = beach.mul(wild);

  // Small pitches can disappear in the 23 m town map. Read the same
  // survey as the blades at terrain vertices.
  const turfed =
    turf && close
      ? varying(
          texture(turf.map, world.sub(turf.centre).div(TURF_SPAN).add(0.5)).r,
          "vTurf"
        )
          .mul(smoothstep(384, 280, close.away))
          .mul(smoothstep(0.84, 0.94, normal.y))
      : float(0);

  const lawn = max(turfed.mul(yard.hard.oneMinus()), yard.lawn);
  const urban = max(town.mul(lawn.oneMinus()), yard.hard);

  // Streets. The kerb distance is exact only at the samples, so edges are
  // softened by the sample spacing as well as the pixel's footprint: far
  // off, a street thinner than either fades rather than breaking up.
  const pixel = length(fwidth(world));

  const blur = max(pixel.mul(0.6), cell.mul(0.35));

  const road = smoothstep(blur, blur.negate(), kerb).mul(open);

  // Footpaths in town, while they're wider than the blur, where there's no
  // map of them.
  const footpath = smoothstep(blur.negate(), blur, kerb)
    .mul(smoothstep(blur, blur.negate(), kerb.sub(FOOTPATH)))
    .mul(urban)
    .mul(wild)
    .mul(smoothstep(FOOTPATH, FOOTPATH * 0.5, blur));

  const paved = road.add(footpath);

  const bushiness = scrub
    .add(float(1).sub(scrub).mul(0.15))
    .mul(float(1).sub(forest))
    .mul(float(1).sub(steep.mul(0.6)))
    .mul(float(1).sub(building))
    .mul(float(1).sub(airport.paved))
    .mul(float(1).sub(paved));

  // Small shrubs' crowns, and the open ground they're on: nothing of either
  // shows under forest, paving or a roof. Tone and slope.
  const uncovered = [forest, building, airport.paved, road, footpath].reduce(
    (left: any, other) => left.mul(float(1).sub(other)),
    float(1)
  );

  const ground = Fn(() => {
    const out = vec3(0).toVar();

    If(uncovered.greaterThan(0), () => {
      const shrubs = shrubMap(detail, world).toVar();

      out.assign(
        vec3(
          openGround({ broad, fine, scrub }, shrubs, yard.lawn),
          canopySlope(shrubs, SHRUB_PERIOD, SHRUB_HEIGHT)
        )
      );
    });

    return out;
  })();

  // The canopy, trees' crowns on a larger, turned grid, or among the plants
  // what's under it: only looked up where there's forest.
  const wooded = Fn(() => {
    // Tone, slope, and how much of the sky it sees.
    const seen = vec4(0, 0, 0, 1).toVar();
    const canopy = close ? forest.mul(close.floor.oneMinus()) : forest;

    If(canopy.greaterThan(0), () => {
      const treeUV = vec2(world.y, world.x.negate()).div(TREE_PERIOD);
      const trees = texture(detail, treeUV);
      const slope = canopySlope(trees, TREE_PERIOD, TREE_HEIGHT);

      seen.assign(
        // Turn the tree map's slope back into world axes.
        vec4(mix(0.45, 1.25, trees.r).mul(FOREST), slope.y.negate(), slope.x, 1)
      );
    });

    if (!close) return seen;
    const { floor } = close;

    If(forest.mul(floor).greaterThan(0), () => {
      const drifts = texture(detail, world.div(DRIFT_PERIOD));

      const leaves = texture(
        detail,
        vec2(world.y, world.x.negate()).div(LEAF_PERIOD)
      );

      const patchy = mix(0.5, 1.4, drifts.a);
      const leaf = smoothstep(0.15, 0.85, leaves.a);
      const tone = patchy.mul(mix(0.25, 1.75, leaf)).mul(FLOOR);
      const sky = mix(0.15, 0.7, leaf);

      const bumps = canopySlope(drifts, DRIFT_PERIOD, DRIFT_HEIGHT);
      seen.assign(mix(seen, vec4(tone, bumps, sky), floor));
    });

    return seen;
  })();

  const wood = forest.mul(float(1).sub(paved));

  // What's left is grass, and there's more of it between the scrub's bushes.
  const grassy = [forest, urban, steep, shore, building, paved].reduce(
    (left: any, other) => left.mul(float(1).sub(other)),
    open
  );

  const climb = fwidth(height);

  const grass = Fn(() => {
    // Tone, slope, and how much of the sky it sees.
    const plain = vec4(1, 0, 0, 1);

    if (!close) return plain;
    const { away, thatch } = close;
    const out = plain.toVar();
    const near = smoothstep(GRASS_SEEN[1], GRASS_SEEN[0], away).mul(grassy);

    If(near.greaterThan(0), () => {
      const rank = grassLength(landcover, uv, normal).mul(lawn.oneMinus());
      const patches = growth(tone, world);
      // Warp the repeat gently with the terrain's broad variations. A
      // continuous lookup keeps the mip footprint smooth across patches.
      const drift = vec2(broad, fine).sub(0.5).mul(2.5);
      const bladeUV = world.add(drift).div(GRASS_PERIOD);
      const blades = texture(sward, bladeUV).toVar();

      // Once cut blades are subpixel, show the grain of bunches of
      // stems. Both scales stay anchored to the ground as the eye moves.
      const bunches = lawn.mul(smoothstep(20, 85, away));

      If(bunches.greaterThan(0), () => {
        blades.assign(mix(blades, texture(sward, bladeUV.mul(0.36)), bunches));
      });

      // Keep individual blades as fine grain. Strong normals on the flat
      // map break up the lighting of the hill at grazing angles.
      const grain = mix(
        mix(LAWN, 1, rank).mul(mix(0.19, 0.4, smoothstep(240, 25, away))),
        0.36,
        bunches
      );

      const slopes = blades.gb
        .sub(0.5)
        .mul(GRASS_SLOPE * 0.45)
        .mul(grain);

      const long = blades.r.div(GRASS_TONE);

      // Stock wear level tracks round a steep paddock, a step above each
      // other, that come and go.
      const step = height.add(patches.mul(1.2)).div(TERRACE).fract();
      const tread = smoothstep(0.5, 0.9, step.sub(0.5).abs().mul(2));

      const worn = smoothstep(0.95, 0.88, normal.y)
        .mul(smoothstep(0.7, 0.78, normal.y))
        .mul(smoothstep(0.42, 0.58, fine))
        .mul(smoothstep(TERRACE * 0.4, TERRACE * 0.15, climb))
        .mul(rank);

      const shade = mix(1, long, grain)
        .mul(mix(1, growthTone(patches), rank))
        .mul(mix(1, mix(0.95, 1.07, tread), worn));

      const sky = mix(1, blades.a.div(GRASS_SKY).min(1), grain.mul(rank));

      const painted = vec4(shade, slopes, sky);

      const under = vec4(
        shade.mul(0.45).add(0.55).mul(THATCH_TONE),
        0,
        0,
        THATCH_SKY
      );

      const drawn = mix(painted, under, thatch.mul(rank));

      out.assign(mix(out, drawn, near));
    });

    return out;
  })();

  const slope = ground.yz.mul(bushiness).add(wooded.yz.mul(wood)).add(grass.yz);

  const detailed = normalize(vec3(normal).sub(vec3(slope.x, 0, slope.y)));

  // Tone: grass, overgrown by scrub and forest, built over, bared on cliffs
  // and at the shore.
  let albedo: any = ground.x
    .mul(grass.x)
    .mul(wateredTone(yard.watered.mul(scrub.oneMinus())));

  // Canopy over the town: the lidar finds bush and back-yard trees inside
  // land OpenStreetMap calls residential.
  albedo = mix(
    albedo,
    mix(
      float(URBAN).mul(mix(0.8, 1.2, fine)),
      yard.tone.mul(mix(0.92, 1.08, fine)),
      yard.hard
    ),
    urban
  );
  albedo = mix(albedo, wooded.x, forest);
  albedo = mix(albedo, float(ROCK).mul(mix(0.8, 1.1, fine)), steep);
  albedo = mix(albedo, float(SAND), shore);
  albedo = mix(albedo, albedo.mul(airport.mowing), airport.field);
  albedo = mix(albedo, airport.albedo, airport.paved);
  albedo = mix(albedo, float(CONCRETE).mul(mix(0.85, 1.1, fine)), footpath);
  albedo = mix(albedo, float(ASPHALT).mul(mix(0.8, 1.15, broad)), road);

  // Roofs, each its own shade (near enough: the blotches are roof-sized),
  // outlined where the footprint's edge is filtered.
  const roof = Fn(() => {
    const out = float(0).toVar();

    If(building.greaterThan(0), () => {
      out.assign(mix(0.35, 1.9, mottle(tone, world.div(37))).mul(ROOF));
    });

    return out;
  })();

  albedo = mix(albedo, roof, building);
  albedo = albedo.mul(
    float(1).sub(building.mul(float(1).sub(building)).mul(1.6))
  );

  albedo = albedo.mul(reliefTone(relief));

  const occlusion: any = mix(
    0.3,
    1,
    smoothstep(0.1, 0.6, clamp(relief, 0, 1))
  ).mul(mix(grass.w, wooded.w, wood.mul(float(1).sub(building))));

  return { color: vec3(albedo), normal: detailed, occlusion };
}
