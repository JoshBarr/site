import {
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  PerspectiveCamera,
  RGFormat,
  Texture,
  TextureLoader,
  Vector2,
  Vector4,
} from "three/webgpu";
import {
  Break,
  Fn,
  If,
  Loop,
  cameraPosition,
  clamp,
  dot,
  float,
  length,
  log2,
  max,
  min,
  mix,
  positionWorld,
  smoothstep,
  sqrt,
  texture,
  uniform,
  vec2,
  vec4,
} from "three/tsl";
import { sunDirection } from "../environment";
import { TREES_URL } from "../trees/manifest";
import type { TerrainManifest } from "./manifest";
import { nztmToWorld } from "./manifest";

// EXPLORATION (?canopy): trees past where they're drawn one by one, as a
// height field the terrain's own pixels march through. The lidar's canopy
// (public/trees/canopy.png: mean height and cover on an 8 m grid, baked by
// the scratch script bake_canopy.py) says how tall the trees are and how
// much of the ground they cover; the detail map's crowns cut that into
// single crowns. Each pixel of ground walks back along its view ray, from
// above the tallest tree down to the ground, and is a crown if the ray went
// through one on the way; then walks toward the sun for the shade of the
// crowns beside it.
//
// It only fills in ground the terrain already draws: a ridge's skyline gains
// no trees, and the crowns are a picture on the ground when seen from close
// by or along it, so it fades out toward the camera where the real trees
// stand.

/** `?canopy`, `?canopy=noshadow`, `?canopy=only` (with ?off=trees to compare). */
export function canopyOption() {
  if (typeof location === "undefined") return null;

  return new URLSearchParams(location.search).get("canopy");
}

/** Metres per repeat of the detail map for the relief's crowns. */
const CROWN_PERIOD = 120;

/** Texels across the detail map (DETAIL_SIZE in surface.ts). */
const DETAIL_TEXELS = 256;

/** View steps down through the canopy, and steps toward the sun. */
const SKIP = canopyOption() === "skip";

const param = (name: string) =>
  Number(
    typeof location === "undefined"
      ? 0
      : new URLSearchParams(location.search).get(name)
  );

/** ?canopymip=1 reads the map a level coarser (16 m), to cost its size. */
const MAP_MIP = param("canopymip") || 0;

const VIEW_STEPS =
  Number(
    typeof location === "undefined"
      ? 0
      : new URLSearchParams(location.search).get("canopysteps")
  ) || 8;

const SUN_STEPS = 3;

/** Dials, on the Inspector's Parameters tab under ?stats. */
export const canopyDials = {
  /** The relief fades in between these distances from the camera, m. */
  start: uniform(700),
  full: uniform(1500),
  /** And out as a pixel grows past a crown, m of ground a pixel. */
  farPixel: uniform(9),
  /** The ray starts this far above the ground, m: over the tallest tree. */
  ceiling: uniform(40),
  /** Share of the gap to the canopy below taken each step. */
  relax: uniform(0.7),
  /** Cover is stretched by this, so crowns in closed bush touch. */
  coverGain: uniform(1.3),
  /** A crown's edge stands this share of the trees' height. */
  wall: uniform(0.45),
  /** Mip levels sharper (negative) than a pixel's footprint. */
  lodBias: uniform(-0.5),
  /** How dark a crown's shade is, 0 black. */
  shade: uniform(0.35),
  /** Height of every crown, times. */
  height: uniform(1),
};

/** The angle a pixel spans, radians. */
const pixelAngle = uniform(0.001).onRenderUpdate(({ camera, renderer }) => {
  if (!renderer || !(camera instanceof PerspectiveCamera)) return 0.001;
  const fov = (camera.fov * Math.PI) / 180;

  return (2 * Math.tan(fov / 2)) / renderer.getDrawingBufferSize(size).y;
});

const size = new Vector2();

export interface CanopyMaps {
  /** R: canopy height / (255 × heightStep); G: cover. */
  map: Texture;
  /** The map's extent in world x/z: (west, north, width, height). */
  bounds: ReturnType<typeof createBounds>;
  heightStep: number;
  shadows: boolean;
}

const createBounds = () => uniform(new Vector4(0, 0, 1, 1));

export function createCanopyMaps(manifest: TerrainManifest): CanopyMaps {
  const bounds = createBounds();
  const map = new TextureLoader().load(`${TREES_URL}/canopy.png`);
  // Two channels of the PNG's three: half the memory of the default RGBA.
  map.format = RGFormat;
  map.colorSpace = NoColorSpace;
  map.flipY = false;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;

  fetch(`${TREES_URL}/canopy.json`)
    .then((response) => response.json())
    .then(({ west, north, width, height }) => {
      const [x, z] = nztmToWorld(manifest, west, north);
      bounds.value.set(x, z, width, height);
    })
    .catch((e) => console.error(`canopy: ${e}`));

  return {
    map,
    bounds,
    // Matches HEIGHT_STEP in the bake.
    heightStep: 0.25,
    shadows: canopyOption() !== "noshadow",
  };
}

/**
 * What the canopy does to a pixel of ground at world x/z `world`, whose
 * terrain normal is `normal` (world space) and whose heights are stretched
 * by `stretch` (the terrain's vertical scale):
 * see what it returns.
 */
export function canopyRelief(
  { map, bounds, heightStep, shadows }: CanopyMaps,
  detail: Texture,
  { world, normal, stretch }
) {
  const dials = canopyDials;
  const toPixel = positionWorld.sub(cameraPosition);
  const distance = length(toPixel);
  const view = toPixel.div(distance);

  // Ground a pixel covers across the view, m: the size of thing it can show.
  const footprint = distance.mul(pixelAngle);

  const weight = smoothstep(dials.start, dials.full, distance).mul(
    smoothstep(dials.farPixel, dials.farPixel.mul(0.5), footprint)
  );

  const level = (texel: number) =>
    max(log2(footprint.div(texel)).add(dials.lodBias), 0);

  const mapSize = 8;
  const mapLevel = level(mapSize).add(MAP_MIP);
  const crownLevel = level(CROWN_PERIOD / DETAIL_TEXELS);
  const uvOf = (xz) => xz.sub(bounds.xy).div(bounds.zw);

  /** The trees' height at a place, m, before crowns are cut from it. */
  const stand = (sample) =>
    sample.r
      .mul(255 * heightStep)
      .mul(dials.height)
      .mul(stretch)
      .mul(weight);

  /** The most a crown stands over the trees' height. */
  const CROWN_TOP = 1.25;

  const read = (xz) => texture(map, uvOf(xz)).level(mapLevel);

  /** The detail map's crowns at world x/z: height, slopes, blotches. */
  const crowns = (xz) =>
    texture(detail, vec2(xz.y, xz.x.negate()).div(CROWN_PERIOD)).level(
      crownLevel
    );

  /**
   * Height of the canopy's top over the ground, m, from the map's sample
   * and the crown pattern's height at a place.
   */
  const crownTop = (sample, crown) => {
    // A crown stands where the pattern's above what the cover leaves bare:
    // the less cover, the fewer and narrower the crowns.
    const cover = clamp(sample.g.mul(dials.coverGain), 0, 1);
    const inside = crown.sub(float(1).sub(cover)).div(max(cover, 0.05));

    // A dome over a wall: the crown's edge is a drop to the ground.
    const dome = dials.wall.add(
      sqrt(clamp(inside, 0, 1)).mul(float(CROWN_TOP).sub(dials.wall))
    );

    return stand(sample)
      .mul(dome)
      .mul(smoothstep(0, 0.04, inside));
  };

  const top = (xz) => crownTop(read(xz), crowns(xz).r);

  // Height gained over the ground per metre back along the view ray, taking
  // the ground as the plane through the pixel.
  const up = max(normal.y, 0.2);
  const rise = max(dot(view, normal).negate().div(up), 0.03);
  const sunRise = dot(sunDirection, normal).div(up);

  const marched = Fn(() => {
    // The crown's slope along the detail map's u; 0 for bare ground, or
    // 1 + the crown's tone where the ray met one; light; its slope along v.
    const result = vec4(0, 0, 1, 0).toVar();

    If(weight.greaterThan(SKIP ? 2 : 0.001), () => {
      const ceiling = dials.ceiling.mul(stretch).mul(weight);
      const reach = min(ceiling.div(rise), 400);

      // Is there canopy anywhere along the reach, and how tall? One coarse
      // read at its middle, as wide as the reach.
      const coarse = texture(map, uvOf(world.sub(view.xz.mul(reach.mul(0.5)))))
        .level(clamp(log2(reach.div(mapSize)), 1, 6))
        .toVar();

      If(coarse.g.greaterThan(0.002), () => {
        // The ray starts over the trees thereabouts, not at the ceiling.
        const start = min(
          stand(coarse)
            .mul(CROWN_TOP * 1.4)
            .add(weight.mul(4)),
          ceiling
        );

        const s = min(start.div(rise), 400).toVar();
        const hit = float(0).toVar();
        const met = vec4(0).toVar();
        const trees = float(0).toVar();
        const least = max(footprint.mul(0.6), 0.4);

        Loop(VIEW_STEPS, () => {
          const height = rise.mul(s);
          const xz = world.sub(view.xz.mul(s));
          const sample = read(xz).toVar();
          const crown = crowns(xz).toVar();
          const canopy = crownTop(sample, crown.r);

          If(canopy.greaterThanEqual(height), () => {
            hit.assign(1);
            met.assign(crown);
            trees.assign(stand(sample));
            Break();
          });

          s.subAssign(
            max(height.sub(canopy).div(rise).mul(dials.relax), least)
          );

          If(s.lessThanEqual(0), () => {
            s.assign(0);
            Break();
          });
        });

        s.assign(max(s, 0).mul(hit));
        const at = world.sub(view.xz.mul(s));
        const height = rise.mul(s);
        // How high up the trees the ray met them: darker down their sides.
        const lift = clamp(height.div(max(trees.mul(CROWN_TOP), 0.5)), 0, 1);

        const tone = mix(0.7, 1.5, met.a).mul(
          mix(0.4, 1.15, smoothstep(0.2, 0.95, lift))
        );

        result.x.assign(met.g.mul(hit));
        result.w.assign(met.b.mul(hit));
        result.y.assign(hit.mul(tone.add(1)));

        if (shadows) {
          // Toward the sun, as far as it takes to clear the trees.
          If(
            sunRise.greaterThan(0.02).and(sunDirection.y.greaterThan(0)),
            () => {
              const tall = max(trees, stand(coarse));
              const clear = max(tall.mul(CROWN_TOP).sub(height), 2);
              const far = min(clear.div(sunRise), 160);
              const shade = float(0).toVar();

              for (let i = 0; i < SUN_STEPS; i++) {
                const t = far.mul((i + 0.6) / SUN_STEPS);
                const above = height.add(t.mul(sunRise));
                const canopy = top(at.add(sunDirection.xz.mul(t)));

                shade.assign(max(shade, smoothstep(0, 1.5, canopy.sub(above))));
              }

              result.z.assign(float(1).sub(shade));
            }
          );
        }
      });
    });

    return result;
  })();

  const cover = marched.y.greaterThan(0.5).select(float(1), float(0));

  return {
    /** 1 where the view ray met a crown. */
    cover,
    /** The crown's albedo, as a multiple of the forest's. */
    tone: marched.y.sub(1),
    /** The detail map's slope channels where it met one (0.5 is level). */
    slope: mix(vec2(0.5), vec2(marched.x, marched.w), cover),
    /** 1 in the sun, 0 in a crown's shade. */
    light: marched.z,
    weight,
    period: CROWN_PERIOD,
  };
}
