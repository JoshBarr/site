import {
  type RefObject,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { WorldQuery } from "../world/sources";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  type WebGPURenderer,
  Camera,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  NoColorSpace,
  RedFormat,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from "three/webgpu";
import {
  abs,
  cameraFar,
  cameraNear,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  dFdx,
  dFdy,
  dot,
  exp,
  float,
  floor,
  fwidth,
  Fn,
  If,
  ivec2,
  linearDepth,
  log,
  log2,
  max,
  min,
  mix,
  normalize,
  perspectiveDepthToViewZ,
  positionGeometry,
  positionWorld,
  pow,
  reflect,
  reflector,
  screenUV,
  select,
  smoothstep,
  sqrt,
  step,
  texture,
  textureLoad,
  uniform,
  vec2,
  varying,
  vec3,
  vec4,
  viewportDepthTexture,
} from "three/tsl";
import { TERRAIN_URL, TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import {
  levelLambert,
  REFLECTION_LAYER,
  seaLevel,
  sunDirection,
  sunIntensity,
  sunlit,
} from "../environment";
import { COAST_URL, openSea } from "../farland/coast";
import { clearTo, earthDrop } from "../farland/air";
import {
  edgeFade,
  hazeColor,
  hazeTransmittance,
  outsideClearing,
} from "../haze";
import {
  type CalmSea,
  GLINT,
  MIRROR,
  MIRROR_SHADED,
  seaReflectance,
  setCalmSea,
  sheen,
  sparkle as sunSparkle,
  sunScatter,
} from "./calm";
import {
  keepMirror,
  MIRROR_KEEP,
  MIRROR_WIDE,
  placeMirror,
} from "./keptMirror";
import { drawInMirrorFog, drawMirrorAhead } from "./mirrorFog";
import { OceanSimulation } from "./OceanSimulation";
import { quakeGlow } from "../quakes/glow";
import { hazeGlowAtNight } from "../skyglow";
import {
  createCascades,
  DEFAULT_CONDITIONS,
  OceanConditions,
} from "./spectrum";
import { glowLeftToVolume } from "../hazeVolume";
import { isWebGPU, useRenderer } from "../renderer";
import { switchedOff } from "../stats";
import { createStillView } from "../stillView";
import { scheduleFor } from "../stagger";
import { devicePixelAngle } from "../landmarks/common";
import { LAST_DEPTH, lastDepthFor } from "../lastDepth";
import { exposeForCost } from "../cost";
import {
  loadSeaWind,
  MAX_WAVE_GAIN,
  openWhitecaps,
  openWind,
  seaWindiness,
} from "./seaWind";
import { readDepths, seaStanding, seaWithin, setIncoming } from "./shelterMap";
import { windVector } from "../weather";
import { hasFirstViewLoaded } from "../loading";
import { VIEW_PRIORITY } from "../frameOrder";
import { canMultiDraw } from "../multiDraw";
import { createSurfaceGeometry, FAR_RADIUS } from "./surfaceGeometry";
import {
  hiddenRadius,
  nearestWater,
  seaInView,
  seaWedge,
  wedgeSlices,
} from "./seaWedge";

export interface OceanQuality {
  /** FFT resolution per cascade. */
  fftSize: number;
  /** Vertices around each ring of the surface mesh. */
  segments: number;
  /** Reflection render size relative to the canvas. */
  reflectionScale: number;
  /** MSAA samples for the reflection. Distortion mostly hides its edges. */
  reflectionSamples: number;
}

export const OCEAN_DESKTOP: OceanQuality = {
  // The mesh can't carry finer waves than 128 gives. Each transform
  // uses 64 lanes and 8 KiB of workgroup memory at this size.
  fftSize: 128,
  segments: 384,
  reflectionScale: 0.35,
  reflectionSamples: 0,
};

export const OCEAN_MOBILE: OceanQuality = {
  fftSize: 128,
  segments: 192,
  reflectionScale: 0.25,
  reflectionSamples: 0,
};

const CASCADE_SIZES = [503, 89, 13];

/** How much of the mirror the far sea shows, past the map (see ./calm.ts). */
const FAR_MIRROR = 0.3;

/** The last of it fades out over this share of FAR_RADIUS, so it has no rim. */
const RIM = 0.25;

/**
 * Past the root there's no depth map, nor shelter or wind maps: it's open
 * sea, this deep, m. Eased to over the last of the root, this share of its
 * half-width.
 */
const DEEP = 300;
const OPEN_OVER = 0.1;

/**
 * How much of the sea a view's given (./seaWedge.ts), each for the cost
 * table to switch (scripts/perf/cost.mjs).
 *
 * `wedge`: only the wedge of the disc the view takes in is drawn, not all
 * of it (?off=seawedge).
 *
 * `skip`: a view with no sea in it (looking down on the land: the map, a
 * street) goes without the sea altogether: its waves aren't worked out, nor
 * its mesh, mirror and depth sheet drawn (?off=seaskip).
 */
const seaView = {
  wedge: !switchedOff("seawedge"),
  skip: !switchedOff("seaskip"),
  rings: !switchedOff("searings"),
};

/**
 * The waves are worked out every other frame where a pixel of the nearest
 * water in view is this wide, m, or wider: in one frame a wave goes half as
 * far. That's from half a kilometre off, at two pixels to a CSS one. It's the
 * haze's off turn (../frame/runFrame.ts), so a frame has the one or the
 * other. ?off=waveturns has them new every frame.
 */
const WAVES_REST = switchedOff("waveturns") ? Infinity : 0.35;
const WAVES_TURN = 0;

/**
 * How many standard deviations up a normal distribution leaves `share` of
 * it above (Abramowitz & Stegun 26.2.23, to 0.0005).
 */
function belowShare(share) {
  const t = sqrt(log(max(share, 1e-6)).mul(-2));

  return t.sub(
    t
      .mul(0.010328)
      .add(0.802853)
      .mul(t)
      .add(2.515517)
      .div(t.mul(0.001308).add(0.189269).mul(t).add(1.432788).mul(t).add(1))
  );
}

/** A slope moves what the mirror shows this far, of the screen, for each 1. */
const MIRROR_NUDGE = 0.12;

/** The mirror as it was: nudged a little by the drawn slope (?off=searough). */
function roughMirrorBefore(mirror: ReturnType<typeof reflector>, slope) {
  if (mirror.uvNode) {
    mirror.uvNode = mirror.uvNode.add(slope.mul(MIRROR_NUDGE));
  }

  return mirror.rgb;
}

/**
 * Half the mirror's spread, either side, in its slope's standard deviations,
 * and how much each tap counts: a Gaussian's, five taps across.
 */
const TAPS = [-1.6, -0.8, 0, 0.8, 1.6].map((at) => ({
  at,
  weight: Math.exp(-0.5 * at * at),
}));

/**
 * Winds at which the sea starts to lose its mirror and has lost it, m/s at
 * 10 m: under a light air, glassy; by a moderate breeze, as rough as its
 * waves.
 */
const GLASSY = 1;
const RUFFLED = 7;

/** The mirror smeared no further than this, of the screen's height. */
const WIDEST = 0.3;

/**
 * The mirror off a rough sea. A facet that leans toward the eye by a slope
 * s turns the reflected ray up by 2s, which on screen is s times the lens's
 * cot(fov / 2) of its height lower down; leaning sideways it turns the ray
 * sideways, by less the lower the eye looks across it. So the drawn waves
 * move the reflection that far, and the waves too fine to draw (`rough`,
 * their slope's variance) smear it up and down by as much, as the long
 * shimmering streaks a windy sea makes of a shore's lights. Without that a
 * gale left the far harbour a mirror of the hills, as still as a calm.
 *
 * Above the horizon the mirror has nothing in it (the reflected ray goes
 * down, under the sea), so nothing's taken from closer to it than the
 * pixel is.
 */
function roughMirror(mirror: ReturnType<typeof reflector>, slope, rough, view) {
  const base: any = mirror.uvNode!;
  // cot(fov / 2): the projection's y scale.
  // SAFETY: a mat4 node's element(i) is its column i, which three's types
  // leave off UniformNode.
  const lens = (cameraProjectionMatrix as any).element(1).y;

  // Along the ground, from the sea to the eye.
  const flat = view.xz.length();
  const eyeward = view.xz.div(max(flat, 1e-4));
  const leaning = slope.dot(eyeward).negate();
  const sideways = slope.dot(vec2(eyeward.y.negate(), eyeward.x));

  // Screen y runs down: lower on the screen is higher in the reflection.
  const moved = vec2(sideways.mul(view.y), leaning).mul(lens);

  // Where the horizon is, straight up the screen from here: where the way
  // to the eye, turned round and levelled, vanishes.
  const away = cameraProjectionMatrix.mul(
    cameraViewMatrix.mul(vec4(eyeward.x.negate(), 0, eyeward.y.negate(), 0))
  );

  const horizon = select(
    away.w.greaterThan(1e-4),
    float(0.5).sub(away.y.div(away.w).mul(0.5)),
    float(-1)
  );

  const nearest = mix(horizon, screenUV.y, 0.1);

  // With no simulation every tap has exactly this same position.
  if (rough === null) {
    const uv = base.add(moved);
    mirror.uvNode = vec2(uv.x, max(uv.y, nearest));

    return mirror.rgb;
  }

  const spread: any = sqrt(rough.mul(0.5)).mul(lens).min(WIDEST);

  let sum: any = vec3(0);
  let total = 0;

  for (const { at, weight } of TAPS) {
    const uv = base.add(moved).add(vec2(0, spread.mul(at)));
    const kept = vec2(uv.x, max(uv.y, nearest));

    // The middle tap is the mirror itself, which keeps it in the material.
    if (at === 0) mirror.uvNode = kept;

    const tap = at === 0 ? mirror : mirror.sample(kept);

    sum = sum.add(tap.rgb.mul(weight));
    total += weight;
  }

  return sum.div(total);
}

/** Without a simulation the sea is flat but shaded the same way. */
function createMaterial(
  renderer: WebGPURenderer,
  simulation: OceanSimulation | null,
  water: Texture,
  coast: Texture,
  index: TileIndex,
  quality: OceanQuality
) {
  // The water's thickness from the last frame's depth, not a copy of this
  // one's (?off=lastdepth for the copy).
  const fromLast = LAST_DEPTH && simulation !== null;
  const cascades = simulation?.cascades ?? [];
  const displacements = simulation?.displacement ?? [];
  const derivatives = simulation?.derivatives ?? [];
  const fftSize = simulation?.size ?? 1;
  const folding = simulation?.folding ?? uniform(new Vector3());
  const { rootSize } = index.manifest;
  const maxDepth = index.manifest.water?.maxDepth ?? 30;
  const sqrtEncoded = index.manifest.water?.encoding === "sqrt";

  // The mesh follows the camera; waves are sampled in world space.
  const world = positionGeometry.xz.add(cameraPosition.xz);
  const distance = positionGeometry.xz.length();

  // 0 in the root, 1 past it: the open sea.
  const openAt = (xz) =>
    smoothstep(
      (rootSize / 2) * (1 - OPEN_OVER),
      rootSize / 2,
      max(abs(xz.x), abs(xz.y))
    );

  const depthAt = (xz) => {
    const v = texture(water, xz.div(rootSize).add(0.5)).r;

    return mix((sqrtEncoded ? v.mul(v) : v).mul(maxDepth), DEEP, openAt(xz));
  };

  // Waves shoal and die in shallow water.
  const shoaling = smoothstep(0.3, 10, depthAt(world));

  // How built-up the sea is here, against the open sea. The longest
  // cascade is the open sea's: the wind's lee doesn't calm it, but land in
  // its way does (./shelterMap.ts). The cascades after it are the wind's
  // (./seaWind.ts). Worked out per vertex and passed down.
  const gusting = !switchedOff("seawind");
  const sheltering = !switchedOff("shelter");

  const open = openAt(world);

  // Both maps end at the root. In open water skip the shelter and flow
  // samples, the upwind search for land and the gust noise.
  const standing: any = varying(
    Fn(() => {
      const height = float(1).toVar();

      if (sheltering) {
        If(open.lessThan(1), () => {
          height.assign(mix(seaStanding(world, rootSize), 1, open));
        });
      }

      return height;
    })()
  );

  // 89 m and 13 m cascades, share whitecapped and speed in m/s.
  const wind: any = varying(
    Fn(() => {
      const outside = vec4(
        1,
        1,
        gusting ? openWhitecaps() : float(0),
        openWind.length()
      );

      const here = outside.toVar();

      if (gusting) {
        If(open.lessThan(1), () => {
          const { built, whitecaps, speed } = seaWindiness(world, rootSize);
          here.assign(mix(vec4(built, whitecaps, speed), outside, open));
        });
      }

      return here;
    })()
  );

  const breeze = wind.w;

  const builtUp = (c: number) =>
    c === 0 ? standing : c === 1 ? wind.x : wind.y;

  // The land's drawn this much taller than it is (../terrain/Terrain.tsx),
  // and its sea with it: the waves' rise, and so their slopes.
  const rise = vec3(1, VERTICAL_SCALE, 1);

  const displacement: any = Fn(() => {
    const moved = vec3(0).toVar();

    cascades.forEach(({ size }, c) => {
      // Outside the fade the cascade contributes exactly zero.
      const fade = float(1).sub(smoothstep(size * 4, size * 16, distance));

      const wave = vec3(0).toVar();

      If(fade.greaterThan(0), () => {
        wave.assign(
          texture(displacements[c], world.div(size)).level(float(0)).xyz
        );
      });

      // Outside the branch so the generated vertex shader shares the
      // wind search between cascades and the fragment varyings.
      moved.addAssign(wave.mul(fade).mul(builtUp(c)).mul(rise));
    });

    return moved;
  })();

  // The vertex's rise, for the shore foam. Passed down: used as is in the
  // fragment stage, each pixel would sample the three cascades again.
  const heave: any = varying(displacement.y);

  const material = new MeshBasicNodeMaterial({ transparent: true });

  // Its own haze, below: the scene's fog fades everything out at the
  // terrain's edge, which the sea runs on past.
  material.fog = false;

  // Past the root it's over the Earth's curve, as the far land is.
  material.positionNode = vec3(
    world.x,
    seaLevel.sub(earthDrop(world, rootSize)),
    world.y
  ).add(displacement.mul(shoaling));

  // How much of the far sea shows, by the far land's air (where it is on a
  // flat Earth), and none of it by the mesh's rim. All of what that air
  // lets through: the land's held to a faint shape, however clear the day,
  // and seen from high up that's the grey of the sea round it. The sea's
  // left the darker, as it is by the nearer land.
  const far: any = varying(
    clearTo(vec3(world.x, seaLevel, world.y)).mul(
      smoothstep(FAR_RADIUS, FAR_RADIUS * (1 - RIM), distance)
    )
  );

  // Fragment: positionGeometry is interpolated, so this is the undisplaced
  // point the vertex sampled from.
  const surface = positionGeometry.xz.add(cameraPosition.xz);
  const depth = depthAt(surface);
  const shallow = smoothstep(0.3, 10, depth);

  // How far gone the map is here, toward the root's edge and past it.
  const gone = edgeFade(surface, rootSize);

  // Metres of sea a pixel spans, the long way.
  const footprint = max(dFdx(surface).length(), dFdy(surface).length());

  let slope: any = vec2(0);
  let jacobian: any = float(1);
  // How far the jacobian strays here, squared, and how far below the
  // 89 m cascade's waves the pixel is: by then its whitecaps are too.
  let folds: any = float(0);
  let blurred: any = float(0);
  // Slope too fine to draw: what the mips have averaged out of the normal.
  let unseen: any = float(0);
  // The same for the mirror, with the ripples in: what roughens it.
  let rough: any = float(0);
  cascades.forEach(({ size }, c) => {
    // (slope x, slope z, jacobian, slope squared)
    const d = texture(derivatives[c], surface.div(size));
    const scale = builtUp(c);
    slope = slope.add(d.xy.mul(scale));

    // The squares' mean less the mean's square. Only where the map's
    // minified: between two texels the same sum is the slope's change
    // across them, which is drawn.
    const minified = log2(footprint.div(size / fftSize)).saturate();

    const hidden = max(d.w.sub(d.xy.dot(d.xy)), 0)
      .mul(scale.mul(scale))
      .mul(minified);

    rough = rough.add(hidden);

    // The finest cascade's ripples are under a pixel from any height, and
    // the glint's never counted them: the look is of the two that draw.
    if (c >= 2) return;

    jacobian = jacobian.add(d.z.sub(1).mul(scale));
    folds = folds.add((c === 0 ? folding.x : folding.y).mul(scale).pow(2));
    unseen = unseen.add(hidden);

    if (c === 1) blurred = minified;
  });
  const steeper = VERTICAL_SCALE * VERTICAL_SCALE;
  slope = slope.mul(shallow).mul(VERTICAL_SCALE);
  unseen = unseen.mul(shallow).mul(shallow).mul(steeper);
  // The spectrum's ripples hardly still with the wind (its tail's as rough
  // at half a metre a second as at five), but a sea in a breath of wind is
  // glassy: it mirrors the hills until the wind picks up past a metre a
  // second or so, and has lost them by a fresh breeze.
  rough = rough
    .mul(shallow)
    .mul(shallow)
    .mul(steeper)
    .mul(smoothstep(GLASSY, RUFFLED, breeze));

  const normal = normalize(vec3(slope.x.negate(), 1, slope.y.negate()));
  const view = normalize(cameraPosition.sub(positionWorld));
  const facing = max(dot(normal, view), 0);
  const fresnel = float(0.02).add(pow(float(1).sub(facing), 5).mul(0.98));

  const reflected = reflect(view.negate(), normal);

  // The sea sits level at the tide's height, which the mirror follows, so a
  // planar mirror is exact for the calm surface; wave slopes then break it
  // up. It renders a cheap terrain stand-in (see REFLECTION_LAYER).
  const mirror = reflector({
    resolutionScale: quality.reflectionScale,
    samples: quality.reflectionSamples,
  });

  mirror.target.rotateX(-Math.PI / 2);

  // The mirror as a level, unruffled sea has it, for the water that runs
  // into this one (./calm.ts): taken before the waves move it, below.
  const level = mirror.uvNode!;

  const calm: CalmSea = {
    mirrored: switchedOff("reflection") ? vec3(0.04) : mirror.sample(level).rgb,
    mirroredBy: (tilt) =>
      switchedOff("reflection")
        ? vec3(0.04)
        : mirror.sample(level.add(tilt.mul(MIRROR_NUDGE))).rgb,
    depthAt,
  };

  // Left out of the material, the mirror isn't rendered.
  const sky = switchedOff("reflection")
    ? vec3(0.04)
    : switchedOff("searough")
      ? roughMirrorBefore(mirror, slope)
      : roughMirror(mirror, slope, simulation ? rough : null, view);

  const sunAmount = max(dot(reflected, sunDirection), 0);

  // In a hill's, a ship's or a cloud's shadow the sun's glint and direct light
  // go; skylight stays, so the body of the water only dims and its reflection
  // barely changes.
  const lit = sunlit;

  // The sun's glint off each facet that mirrors it.
  const sparkle = sunSparkle(sunAmount);

  // Far off, the waves that carry those glints are smaller than a pixel and
  // averaged out of the normal, so the glint stopped a couple of kilometres
  // out and the far sea was a mirror. There the glints' average stands in:
  // how likely a wave is to have the slope that mirrors the sun to the eye,
  // taking the slopes the mips averaged away as Gaussian about the one
  // drawn. Its peak spreads the sparkle's own light over that range of
  // slopes: a lobe cos^n about the mirror direction is one of slope variance
  // 1/4n each way, since a reflection turns twice as far as its surface.
  // Worked in slopes, it comes out as the long narrow path a low sun lays
  // on the water, not a round patch.
  const half = normalize(view.add(sunDirection));
  const mirroring = half.xz.div(max(half.y, 0.05)).negate();
  const miss = mirroring.sub(slope);
  const spread = max(unseen.mul(0.5), 1e-5);

  const path = exp(miss.dot(miss).div(spread.mul(-2)))
    .div(spread)
    .mul(40 / (4 * GLINT));

  // All sparkle where every wave's drawn, all path where none is.
  const averaged = unseen.div(unseen.add(1 / GLINT));

  const glint = mix(sparkle, path, averaged)
    .add(sheen(sunAmount))
    .mul(sunIntensity)
    .mul(lit);

  // Lit like the land: sun on a level surface plus the sky (the scene's
  // ambient light), over π as for a Lambertian albedo. Keeps the water darker
  // than the shore whatever the light.
  const irradiance = levelLambert;

  // Light that enters and scatters back out: less of it the deeper the
  // water, and brighter on crests facing the sun (./calm.ts).
  const scatter = vec3(seaReflectance(depth).mul(irradiance)).add(
    sunScatter(max(dot(normal, sunDirection), 0))
      .mul(sunIntensity)
      .mul(lit)
  );

  // Whitecaps where the surface folds over (jacobian drops below 1), and
  // the wind's: where it squeezes most, as much of the sea as the wind
  // there whitecaps (./seaWind.ts). The drawn waves' squeeze barely grows
  // with the wind, so at a fixed squeeze a gale had no more than a breeze,
  // and a windy harbour none. Too far off to draw, their share of the sea.
  const capped = wind.z;

  const squeezed = float(1)
    .sub(jacobian)
    .div(max(sqrt(folds), 1e-3));

  const threshold = belowShare(capped);

  const windCaps = mix(
    smoothstep(threshold.sub(0.3), threshold.add(0.3), squeezed),
    capped,
    blurred
  );

  const whitecaps = max(
    smoothstep(0.85, 0.35, jacobian),
    switchedOff("whitecaps") ? float(0) : windCaps
  ).mul(shallow);

  // Water thickness along the view ray, from the scene depth behind it: a
  // copy of the frame's depth as it stands when the sea's drawn.
  const behind = fromLast ? null : viewportDepthTexture();

  // With the last frame's depth, deep water's known by the map alone: what
  // the depth has there is the sheet that stands in for the sea's own
  // (createDeepSheet), which would read as no water at all.
  const deep: any = fromLast ? smoothstep(DEEP_FROM, DEEP_BY, depth) : float(0);

  const thickness: any = behind
    ? linearDepth(behind).sub(linearDepth()).mul(cameraFar.sub(cameraNear))
    : thicknessLast(max(gone, deep));

  // A continuous band that swells and recedes with the waves. Not past
  // the map: there's only the far land's coast behind the water there, too
  // far off for the depth to tell how much water's over it.
  const shoreFoam = float(1)
    .sub(smoothstep(0, 1.2, thickness))
    .mul(mix(0.45, 1, smoothstep(-0.3, 0.6, heave.add(slope.x.mul(2)))))
    .mul(float(1).sub(gone))
    .mul(float(1).sub(deep));

  const foam = max(whitecaps, shoreFoam.mul(0.8));

  // Held back a little: a full-strength mirror reads as glass, not sea.
  // And past the map more: seen from a height it's the horizon's haze the
  // far sea mirrors, which is about the far land's grey, and the land was
  // lost in it. This keeps the sea the darker of the two, as it is by the
  // nearer land.
  const reflection = sky.mul(mix(MIRROR_SHADED, 1, lit));
  const mirrorShare = fresnel.mul(mix(MIRROR, FAR_MIRROR, gone));

  const color = mix(scatter, reflection, mirrorShare).add(glint);

  const sea = mix(color, vec3(irradiance.mul(0.5)), foam).add(
    quakeGlow(surface)
  );

  // The haze, as the scene's fog has it on everything else (see Atmosphere
  // in ../WellingtonScene.tsx), but where that fades the map out toward
  // the root's edge, the sea goes over to the far land's thinner air and
  // carries on to it: all but toward the land out there that nothing
  // draws, where it's lost in the haze as before.
  const seen = mix(
    hazeTransmittance(cameraPosition, positionWorld),
    far.mul(openSea(coast, surface)),
    gone
  );

  const haze = hazeColor(positionWorld.sub(cameraPosition), varying);

  const hazed = glowLeftToVolume(renderer)
    ? haze
    : haze.add(hazeGlowAtNight(cameraPosition, positionWorld, "surface"));

  const hazing = float(1).sub(seen).mul(outsideClearing(positionWorld));

  material.colorNode = mix(sea, hazed, hazing);

  // See the sea floor through the shallows.
  // Slightly clear: the floor shows through the first few metres.
  material.opacityNode = mix(
    max(float(1).sub(exp(thickness.mul(-0.25))), foam),
    1,
    max(gone, deep)
  );

  // The sea floor's depth is left in the frame for the next to read.
  if (fromLast) material.depthWrite = false;

  return { material, mirror, calm, behind };
}

/**
 * Reading the last frame's depth, the water's taken as deep from here to
 * here by the depth map, m, and the sheet that stands in for the sea's
 * depth is laid where it's deeper than this. Terrain wholly under 10 m isn't drawn
 * (SEABED_HIDDEN in ../terrain/Terrain.tsx).
 */
const DEEP_FROM = 6.5;
const DEEP_BY = 8;
const SHEET_FROM = 8.5;

/** Water whose floor the last frame didn't show is this thick, m. */
const UNSEEN = 1000;

/** The four pixels round a point, from the one up and left of it. */
const LAST_PIXELS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;

/**
 * The water's thickness along the view ray, m, by the last frame's depth
 * (../lastDepth.ts): the sea's point is found in that frame's view, and
 * what was drawn there then is the sea floor now, unless it was something
 * in front of the sea or off the screen.
 */
function thicknessLast(opaque) {
  return Fn((builder) => {
    const lastDepth = lastDepthFor(builder.renderer);
    const was = lastDepth.into.mul(vec4(positionWorld, 1)).toVar();
    // Derivatives must see the whole quad, even at the edge of the branch.
    const slack = fwidth(was.w).mul(1.5).add(0.2).toVar();
    const thickness = float(UNSEEN).toVar();

    // Where the map already makes the water opaque and foam-free,
    // neither shoreline foam nor opacity depends on last frame's depth.
    If(lastDepth.valid.greaterThan(0).and(opaque.lessThan(1)), () => {
      thickness.assign(reconstructThickness(was, slack, lastDepth));
    });

    return thickness;
  })();
}

function reconstructThickness(
  was,
  slack,
  lastDepth: ReturnType<typeof lastDepthFor>
) {
  const at = was.xy.div(was.w);
  const uv = vec2(at.x.mul(0.5).add(0.5), at.y.mul(-0.5).add(0.5));

  // The four of that frame's pixels round the point, and where it lies
  // among their middles.
  const among = uv.mul(lastDepth.size).sub(0.5);
  const corner = floor(among);
  const within = among.sub(corner);
  const edge = lastDepth.size.sub(1);

  const depths = LAST_PIXELS.map(
    ([x, y]) =>
      textureLoad(
        lastDepth.map,
        ivec2(corner.add(vec2(x, y)).clamp(vec2(0), edge))
      ).r
  );

  // How far off, along that camera's axis, the scene was at a depth.
  const metres = (depth) =>
    perspectiveDepthToViewZ(depth, lastDepth.near, lastDepth.far).negate();

  const here = was.w;

  const onScreen = here
    .greaterThan(0)
    .and(abs(at.x).lessThan(1))
    .and(abs(at.y).lessThan(1));

  // Looking low across shallow water, the floor's a pixel's depth further
  // off with each row up the screen, several times the water over it, and
  // the camera moving puts the point anywhere between two of last frame's
  // rows: read from the nearest pixel, the thickness stepped by that much
  // wherever the nearest changed, in bands across Porirua Harbour and
  // Pauatahanui Inlet that crawled as the camera went. So over a floor
  // that's one smooth surface across the four (they're no further apart
  // than a level one would be), the depth is taken between them: depth
  // runs straight across a flat surface on the screen, so that's the
  // floor's own there. Where they're not (a shore, a hull, the sky), the
  // nearest, as before: between a hull and the floor behind it there's
  // nothing. With the camera still the point's on a pixel's middle and
  // it's that pixel's either way. ?off=depthblend for the nearest always.
  // Perspective depth increases with distance. Only the two extremes
  // need converting to metres to measure the spread.
  const [a, b, c, d] = depths;

  const level = metres(max(max(a, b), max(c, d)))
    .sub(metres(min(min(a, b), min(c, d))))
    .lessThan(slack.mul(2));

  const nearest = step(0.5, within);

  const share = switchedOff("depthblend")
    ? nearest
    : select(level, within, nearest);

  const there = metres(
    mix(
      mix(depths[0], depths[1], share.x),
      mix(depths[2], depths[3], share.x),
      share.y
    )
  );

  const behind = there.greaterThan(here.sub(slack));

  return select(onScreen.and(behind), max(there.sub(here), 0), float(UNSEEN));
}

/**
 * Reading the last frame's depth, the sea leaves the frame's own alone,
 * and where there's no sea floor drawn under it the frame would have none:
 * taken for sky by the clouds, the haze and the lens. This is a flat sheet at the sea's
 * level, drawn last, that writes depth and nothing else where the water's
 * deep.
 */
function createDeepSheet(calm: CalmSea, rootSize: number, segments: number) {
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    colorWrite: false,
  });

  const world = positionGeometry.xz.add(cameraPosition.xz);

  material.fog = false;
  material.positionNode = vec3(
    world.x,
    seaLevel.sub(earthDrop(world, rootSize)),
    world.y
  );
  material.colorNode = vec3(0);
  material.opacityNode = step(SHEET_FROM, calm.depthAt(world));
  material.alphaTest = 0.5;

  const sheet = new Mesh(createSurfaceGeometry(segments).geometry, material);

  sheet.name = "deep sea depth";
  sheet.frustumCulled = false;
  sheet.renderOrder = 1000;

  return sheet;
}

/**
 * The copy of the scene's depth is made this often with the camera still,
 * in frames. Making it ends the scene's pass and starts it again, with all
 * of the frame so far stored and loaded back: 0.9 ms of a city view's frame
 * on an M1, the largest part of what the sea costs. What it's read for is
 * how much water is over the sea floor and the shore, which stand still. A
 * ship's hull is all that moves in it: where one's just been, the copy has
 * it there still for these few frames (half a metre at a ferry's speed),
 * which the sea shades as the foam at its stern. ?off=stilldepth copies it
 * every frame, as it was.
 */
const DEPTH_HELD = switchedOff("stilldepth") ? 1 : 4;

/** Which of those frames is its turn (see ../stillView.ts). */
const DEPTH_TURN = 0;

const drawn = new Vector2();

/**
 * Has `behind` (a viewportDepthTexture node) keep its copy while `camera`
 * is still, for DEPTH_HELD frames.
 */
function holdDepth(
  behind: ReturnType<typeof viewportDepthTexture>,
  camera: Camera
) {
  if (DEPTH_HELD <= 1) return;

  const view = createStillView(camera, DEPTH_HELD, DEPTH_TURN);
  const copy = behind.updateBefore.bind(behind);

  behind.updateBefore = (frame) => {
    const target = frame.renderer?.getRenderTarget();

    if (target) drawn.set(target.width, target.height);
    else frame.renderer?.getDrawingBufferSize(drawn);

    if (view.stands(drawn.x, drawn.y)) return;

    view.made(drawn.x, drawn.y);

    return copy(frame);
  };
}

export function Ocean({
  index,
  quality,
  reflection,
  conditions = DEFAULT_CONDITIONS,
}: {
  index: TileIndex;
  quality: OceanQuality;
  reflection?: RefObject<Camera | null>;
  conditions?: OceanConditions;
}) {
  const renderer = useRenderer();
  const camera = useThree((state) => state.camera);
  const world = useContext(WorldQuery);
  const supported = isWebGPU(renderer);
  const rested = useRef(false);

  const reflected = useMemo(
    () => (reflection && !switchedOff("reflection") ? new Camera() : null),
    [reflection]
  );

  useLayoutEffect(
    () => () => {
      if (reflection && reflection.current === reflected)
        reflection.current = null;
    },
    [reflection, reflected]
  );
  const water = useLoader(TextureLoader, `${TERRAIN_URL}/water.png`);
  const coast = useLoader(TextureLoader, COAST_URL);

  const { simulation, mesh, mirror, calm, kept, sheet, travel } =
    useMemo(() => {
      for (const map of [water, coast]) {
        // Greys, read for .r: one byte a texel, where the image would be four.
        map.format = RedFormat;
        map.colorSpace = NoColorSpace;
        // Row 0 is the northern edge, matching world -z.
        map.flipY = false;
        map.minFilter = map.magFilter = LinearFilter;
        map.generateMipmaps = false;
      }

      // The simulation needs compute shaders writing storage textures, which
      // the WebGL 2 fallback can't do.
      const simulation = supported
        ? new OceanSimulation(quality.fftSize, createCascades(CASCADE_SIZES))
        : null;

      const { material, mirror, calm, behind } = createMaterial(
        renderer,
        simulation,
        water,
        coast,
        index,
        quality
      );

      if (behind) holdDepth(behind, camera);

      const sheet =
        LAST_DEPTH && simulation
          ? createDeepSheet(calm, index.manifest.rootSize, 48)
          : null;

      const { segments } = quality;
      const indirect = canMultiDraw(renderer);

      const { geometry, draw } = createSurfaceGeometry(
        segments,
        indirect ? "indirect" : "direct"
      );

      const mesh = new Mesh(geometry, material);

      // As far as a wave can carry a point: allow for the strongest local
      // gust, both displacement scales and rounding in the FFT and its
      // half-float storage.
      const travel = () =>
        simulation
          ? simulation.excursion *
              MAX_WAVE_GAIN *
              Math.max(VERTICAL_SCALE, Math.abs(simulation.choppiness.value)) *
              1.05 +
            1
          : 0;

      // The slices the camera it's drawn for can see, and no more.
      mesh.onBeforeRender = (_renderer, _scene, viewer) => {
        const { start, count } = seaView.wedge
          ? wedgeSlices(seaWedge(viewer, seaLevel.value), segments)
          : { start: 0, count: segments };

        draw(
          start,
          count,
          indirect && seaView.wedge
            ? hiddenRadius(viewer, seaLevel.value, travel())
            : 0,
          // Fewer rings where they're finer than the screen (?off=searings).
          seaView.rings
            ? {
                height: viewer.matrixWorld.elements[13] - seaLevel.value,
                pixel: devicePixelAngle.value,
                waves:
                  (simulation?.swell ?? 0) * MAX_WAVE_GAIN * VERTICAL_SCALE,
              }
            : undefined
        );
      };

      mirror.reflector.getVirtualCamera(camera).layers.set(REFLECTION_LAYER);

      // The land and buildings kept, the sky new (?off=mirrorkeep for all of
      // it drawn every frame).
      const kept =
        MIRROR_KEEP && supported && !switchedOff("reflection")
          ? keepMirror(mirror, camera, quality.reflectionScale, seaWithin)
          : null;

      drawInMirrorFog(mirror.reflector);

      mesh.frustumCulled = false;
      // After the terrain, so the depth behind the water is known.
      mesh.renderOrder = 1;

      exposeForCost({ sea: { simulation, mirror: mirror.reflector, seaView } });

      return { simulation, mesh, mirror, calm, kept, sheet, travel };
    }, [index, quality, water, coast, supported, camera, renderer]);

  // The frame's depth kept for the next, while the sea reads it.
  useEffect(
    () => (sheet ? lastDepthFor(renderer).want() : undefined),
    [sheet, renderer]
  );

  // What runs out into the sea is shaded as it is, where they meet.
  useEffect(() => {
    setCalmSea(calm);

    return () => setCalmSea(null);
  }, [calm]);

  useEffect(() => {
    const { maxDepth = 30, encoding } = index.manifest.water ?? {};

    readDepths(water.image, index.manifest.rootSize, (byte) => {
      const v = byte / 255;

      return (encoding === "sqrt" ? v * v : v) * maxDepth;
    });
  }, [water, index]);

  useEffect(() => {
    const sea = simulation?.setConditions(conditions);

    // A sea that's measured has come from elsewhere; the wind's own grows
    // back past the land, over its fetch.
    if (sea) {
      setIncoming({
        open: sea.open,
        from: sea.from,
        length: sea.length,
        grows: conditions.sea ? undefined : conditions.fetch,
      });
    }

    const [x, z] = windVector(conditions.windSpeed, conditions.windDirection);
    openWind.value.set(x, z);
  }, [simulation, conditions]);

  useEffect(() => {
    if (supported && !switchedOff("seawind")) {
      loadSeaWind().catch((e) => console.error("[sea wind]", e));
    }
  }, [supported]);

  useEffect(
    () => drawMirrorAhead(mirror.reflector, camera, mesh),
    [mirror, camera, mesh]
  );

  useEffect(
    () => () => {
      simulation?.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
      kept?.dispose();
      sheet?.geometry.dispose();
      sheet?.material.dispose();
    },
    [simulation, mesh, kept, sheet]
  );

  useFrame((state) => {
    mirror.target.position.y = seaLevel.value;

    // Not before the first view's in: the sea's shaders are made ready
    // under that, drawn or not. Nor without the kept mirror, which squares
    // three's account of a frame with no mirror drawn in it (see
    // ./keptMirror.ts): the fallbacks draw the sea always.
    const skipped =
      seaView.skip &&
      kept !== null &&
      hasFirstViewLoaded() &&
      !seaInView(camera, seaLevel.value, seaWithin);

    const seen = !skipped;

    // The consumer runs after this frame's tide, sea visibility and camera
    // are final. Prepare the view without touching the renderer's camera.
    if (reflection && reflected) {
      if (seen)
        placeMirror(reflected, camera, seaLevel.value, kept ? MIRROR_WIDE : 1);
      reflection.current = seen ? reflected : null;
    }

    mesh.visible = seen;

    if (world) world.sea = seen;

    if (sheet) sheet.visible = seen;

    // Never two frames running, whoever's counting the turns.
    const rests =
      !rested.current &&
      !scheduleFor(camera).turn(2, WAVES_TURN) &&
      nearestWater(camera, seaLevel.value, travel()) * devicePixelAngle.value >=
        WAVES_REST;

    rested.current = rests;
    simulation?.update(renderer, state.clock.elapsedTime, seen && !rests);
  }, VIEW_PRIORITY);

  return (
    <>
      <primitive object={mesh} name="ocean" />
      <primitive object={mirror.target} />
      {kept && <primitive object={kept.sheet} />}
      {sheet && <primitive object={sheet} />}
    </>
  );
}
