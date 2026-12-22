import {
  type Camera,
  ComputeNode,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  type Node,
  Storage3DTexture,
  type Texture,
  type TextureNode,
  Vector2,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import {
  Fn,
  If,
  Loop,
  dot,
  exp,
  mix,
  float,
  fract,
  getViewPosition,
  instanceIndex,
  int,
  ivec2,
  ivec3,
  max,
  min,
  normalize,
  screenUV,
  sqrt,
  storageTexture3D,
  texture,
  texture3D,
  textureLoad,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { lightsFor, SHADOW_MAP_SIZE } from "./environment";
import { windowLights } from "./buildings/wall";
import { clearRadius, hazeAlongRay, hazeSunlit, outsideClearing } from "./haze";
import { cityLightAt } from "./skyglow";
import { bindingsFor } from "./lighting/bindings";
import { skyForRenderer } from "./sky/skyModel";
import { createVolumeHistory } from "./air/volumeHistory";
import { fogBanksFor, fogOpticalDepth } from "./air/fogBanks";
import { localLightsFor, localLightAt } from "./air/localLights";
import { computeWithFrame } from "./frame/compute";
import { track } from "./loading";
import { isWebGPU } from "./renderer";
import { perRenderer } from "./rendererResources";
import { switchedOff } from "./stats";

// The haze's light and shadow as a volume: a grid over the view, a cell for
// every few pixels across and down and a slice for every stretch of depth
// (froxels), filled once a frame by a compute pass. Each column of cells is
// one ray walked out from the eye, asking of every stretch of haze whether
// the sun reaches it: past the clouds (their shadow map) and past the hills
// (the sun's own). Every cell holds the sum so far, so a pixel reads its
// answer in one filtered tap at its own depth.
//
// It stands in for hazeShadow's march, which walked ten steps a pixel at a
// quarter of the clouds' size and blurred the result across the screen: a
// ridge took on the shadow of the valley behind it, and a hill's own shadow
// in the air wasn't there at all. Here a ridge and the valley behind it read
// different cells, and there are 64 steps to a ray. It isn't cheaper: on the
// M1 at 2880×1800 a frame takes about 0.4 ms longer with it than with the
// march (the pass itself about 0.6 ms). That measurement used the
// original 14,400 rays, still available with ?off=fineair.

/** Depth intervals along each ray. */
const DEPTH = 64;

/**
 * Times a slice the hills' shadow is asked after. Once, each ray's stagger
 * showed as stripes down the hills; four cost 0.3 ms more than two and
 * looked the same.
 */
const SUB = 2;

/** As far as the volume reaches, m: the cloud shadow map ends, and the haze hides it. */
const REACH = 20000;

/**
 * How far behind the hills' shadow map a point must be to count as in
 * shadow, of the map's depth (60 km): the air just over a slope would
 * otherwise flicker in and out of the slope's own shadow.
 */
const BIAS = 3e-4;

/** What the page asked of the sun's glow in lit haze, of its own: ?rays=2. */
function askedRays() {
  const asked = new URLSearchParams(globalThis.location?.search ?? "").get(
    "rays"
  );

  return asked === null ? 1 : Number(asked) || 1;
}

/** Whether the scene's frames have the volume (see frame/graph.ts). */
export const hasHazeVolume = (renderer: { backend: object }) =>
  isWebGPU(renderer) &&
  !["clouds", "hazeshadow", "froxels"].some((name) => switchedOff(name));

/**
 * Whether the volume carries the city's glow in the haze for the camera's own
 * view, and so what's drawn there needs nothing in its fog for it. The sea's
 * mirror is drawn from under the sea, where the volume doesn't look: it has a
 * fog of its own (see mirrorFog). The code for it was in every shader and never
 * run, and a night frame was 0.45 ms longer for it (an M1 at 2880x1408).
 */
export const glowLeftToVolume = (renderer: { backend: object }) =>
  hasHazeVolume(renderer) && !switchedOff("airglow");

/** The one a renderer's frames share, and how many of them have it. */
interface Shared {
  volume: HazeVolume | null;
  camera: Camera | null;
  fine: boolean;
  users: number;
}

const sharedFor = perRenderer((): Shared => ({
  volume: null,
  camera: null,
  fine: false,
  users: 0,
}));

/**
 * The volume for `camera`, kept while the frame's passes are made again (rain
 * starting, say): a new one has to be compiled, and for the frames that takes
 * the city's glow would be out. `dispose` gives it back.
 */
export function shareHazeVolume(
  renderer: WebGPURenderer,
  camera: Camera,
  fine: boolean
) {
  const shared = sharedFor(renderer);

  if (shared.camera !== camera || shared.fine !== fine) {
    shared.volume?.dispose();
    shared.volume = null;
  }

  const volume = (shared.volume ??= createHazeVolume(
    renderer,
    camera,
    fine,
    lightsFor(renderer)
  ));

  shared.camera = camera;
  shared.fine = fine;
  shared.users++;

  return {
    volume,
    dispose() {
      shared.users--;

      // The next ones are made in the same turn as these are given up.
      queueMicrotask(() => {
        if (shared.users || shared.volume !== volume) return;
        volume.dispose();
        shared.volume = null;
      });
    },
  };
}

export type HazeVolume = ReturnType<typeof createHazeVolume>;

/**
 * The volume, for the scene's `camera`. `update` fills it, each frame
 * before the scene's drawn; `sample` reads it at a pixel, by the scene's
 * depth texture.
 */
function createHazeVolume(
  renderer: WebGPURenderer,
  camera: Camera,
  fine: boolean,
  { cloudShadowMap, sunLight }: ReturnType<typeof lightsFor>
) {
  const cameraPosition = uniform(camera.position);
  const cameraWorld = uniform(camera.matrixWorld);
  const projectionInverse = uniform(camera.projectionMatrixInverse);
  const banks = fogBanksFor(renderer);
  const local = localLightsFor(renderer);
  const scatter = !switchedOff("localscatter") && !switchedOff("locallights");
  // Haze has two directional sources. Twilight can outlast the sun,
  // and the moon can light the haze after the sky model has faded.
  const { daylight } = skyForRenderer(renderer);
  const { sunIntensity } = bindingsFor(renderer);
  const directional = daylight.greaterThan(0).or(sunIntensity.greaterThan(0));

  const dense = uniform(0);
  const near = uniform(0);
  // Extra vertical samples resolve a shallow bank against the horizon.
  const columns = fine ? 192 : 160;
  const rows = fine ? 120 : 90;

  const allocate = () => {
    const volume = new Storage3DTexture(columns, rows, DEPTH);

    volume.type = HalfFloatType;
    volume.magFilter = volume.minFilter = LinearFilter;
    volume.generateMipmaps = false;

    return volume;
  };

  const volume = allocate();

  const history =
    fine && !switchedOff("airhistory") ? createVolumeHistory(camera) : null;

  const alternate = history ? allocate() : null;
  // Swap the sampled and storage bindings after a completed dispatch.
  // The frame and cloud shaders both follow the last completed result.
  const shown = texture3D(volume);
  const source = alternate && texture3D(alternate);
  let write: ReturnType<typeof storageTexture3D> | null = null;

  const hills = !switchedOff("hillshafts");
  const shadowMatrix = uniform(sunLight.shadow.matrix);

  /**
   * The size of the scene's depth as last drawn, which says where each ray
   * met the ground a frame ago. Past there a ray's under the ground, where
   * the sun's map calls everything shadowed.
   */
  const depthSize = uniform(new Vector2(1, 1));

  /** How far along a ray, 0..1 of REACH, cell boundary `u` lies. */
  // Cubic spacing buys twelve intervals in the first 150 m, versus
  // five. Keep the quadratic allocation when no local lights are near.
  const boundary = (u) =>
    u
      .mul(u)
      .mul(mix(1, u, near))
      .mul(REACH);

  // Each lot of the frame's passes has a depth of its own.
  let groundDepth: TextureNode | null = null;

  const build = (sunDepth: Texture | null, sceneDepth: TextureNode | null) =>
    Fn(() => {
      const x = instanceIndex.mod(columns).toVar();
      const y = instanceIndex.div(columns).toVar();
      const uv = vec2(x, y).add(0.5).div(vec2(columns, rows)).toVar();
      const view = getViewPosition(uv, float(0.5), projectionInverse);
      const direction = normalize(cameraWorld.mul(vec4(view, 0)).xyz).toVar();

      // A different stagger for each ray, so the slices' banding comes out
      // as grain, and as unlike its neighbours' as can be (the R2 sequence),
      // so the filtered read (four rays to a pixel) smooths it.
      const jitter = fract(
        dot(vec2(x, y), vec2(0.7548776662, 0.569840291))
      ).toVar();

      // Where this ray met the ground last frame, m.
      const ground = float(1e9).toVar();

      if (sceneDepth) {
        // Zero size disables only the ground limit on a new view.
        If(depthSize.x.greaterThan(0), () => {
          const at = ivec2(uv.mul(depthSize).min(depthSize.sub(1)));
          const depth = textureLoad(sceneDepth, at).r;

          ground.assign(
            depth
              .greaterThanEqual(0.99999)
              .select(
                1e9,
                getViewPosition(uv, depth, projectionInverse).length()
              )
          );
        });
      }

      // Transform the ray once. Each of its 128 shadow tests then needs
      // only the distance along it, since the sun's camera is orthographic.
      const origin =
        sunDepth && shadowMatrix.mul(vec4(cameraPosition, 1)).xyz.toVar();

      const ray = sunDepth && shadowMatrix.mul(vec4(direction, 0)).xyz.toVar();

      /** Whether the sun's over the hills at distance t along this ray. */
      const overHills = (t) => {
        if (!sunDepth || !origin || !ray) return float(1);

        const coord = origin.add(ray.mul(t)).toVar();
        const st = vec2(coord.x, coord.y.oneMinus());

        const inside = st.x
          .greaterThan(0)
          .and(st.x.lessThan(1))
          .and(st.y.greaterThan(0))
          .and(st.y.lessThan(1))
          .and(coord.z.greaterThan(0))
          .and(coord.z.lessThan(1));

        const texel = ivec2(
          st.mul(SHADOW_MAP_SIZE).clamp(0, SHADOW_MAP_SIZE - 1)
        );

        const nearest = textureLoad(sunDepth, texel).r;

        return inside.and(coord.z.greaterThan(nearest.add(BIAS))).select(0, 1);
      };

      const lost = float(0).toVar();
      const lit = float(0).toVar();
      const glow = float(0).toVar();
      const through = float(1).toVar();
      const hill = float(1).toVar();
      const bankThrough = float(1).toVar();
      const start = float(0).toVar();

      const transmittance = hazeAlongRay(cameraPosition.y, direction.y);

      // How the haze glows this way where the sun's on it. The shares of it
      // lit and shadowed are kept as that much light: it changes over tens
      // of degrees, a ray's a fraction of one, and by the ray it's 23,000
      // lobes and table reads a frame in place of one or two a pixel.
      const glowing = float(0).toVar();

      If(directional, () => {
        glowing.assign(hazeSunlit(direction));
      });

      Loop(DEPTH, ({ i }) => {
        const far = boundary(float(i).add(1).div(DEPTH)).toVar();

        // The hills' shadows are sharp, and a ray toward a low sun runs
        // along their edges: asked several times a slice. Under the ground
        // the answer's kept from the last of the air: it's the pixels beside
        // this ray, seeing past the ground it met, that read these cells.
        const p = cameraPosition.add(
          direction.mul(boundary(float(i).add(0.5).div(DEPTH)))
        );

        const seen = float(0).toVar();
        If(directional, () => {
          const hills = float(0).toVar();

          for (let sub = 0; sub < SUB; sub++) {
            const t = boundary(
              float(i).add(jitter.add(sub).div(SUB)).div(DEPTH)
            );

            If(t.lessThan(ground), () => {
              hill.assign(overHills(t));
            });
            hills.addAssign(hill.div(SUB));
          }

          // The clouds' are soft: once, midway.
          seen.assign(cloudShadowMap.sample(p).mul(hills));
        });
        // What this stretch of haze adds to the ray, of all it could.
        const length = far.sub(start).toVar();
        If(dense.greaterThan(0), () => {
          // A distant interval can span hundreds of metres horizontally.
          // Split the bank integral, keeping its soft edges out of phase
          // with the volume grid. Skip the noise reads outside the layer.
          const half = length.mul(0.5);
          const a = cameraPosition.add(direction.mul(start.add(half.mul(0.5))));
          const b = cameraPosition.add(direction.mul(far.sub(half.mul(0.5))));

          const footprint = projectionInverse
            .mul(vec4(0, 1, 0, 0))
            .y.mul(far)
            .mul(0.88 / rows);

          const tau = fogOpticalDepth(
            banks,
            a,
            direction.y,
            half,
            footprint
          ).add(fogOpticalDepth(banks, b, direction.y, half, footprint));

          bankThrough.mulAssign(exp(tau.negate()));
        });
        const beyond = transmittance(far).mul(bankThrough).toVar();
        // Keep the old transmission until all uses of the difference have
        // been materialised. The local and regional sources share extinction.
        const share = through.sub(beyond).toVar();

        If(directional, () => {
          lost.addAssign(share.mul(float(1).sub(seen)));
          lit.addAssign(share.mul(seen));
        });
        through.assign(beyond);

        // And at night, the city's light on this stretch (see skyglow).
        If(windowLights.greaterThan(0), () => {
          glow.addAssign(share.mul(cityLightAt(p)));
        });

        if (scatter) {
          If(local.active.greaterThan(0).and(start.lessThan(165)), () => {
            // Two samples across a nearby slice keep a passing beam from
            // disappearing between consecutive depth boundaries.
            for (const fraction of [0.25, 0.75]) {
              const at = cameraPosition
                .add(direction.mul(start.add(length.mul(fraction))))
                .toVar();

              const light = localLightAt(local, at, direction);
              glow.addAssign(
                share.mul(dot(light, vec3(0.3, 0.6, 0.1))).mul(3.2)
              );
            }
          });
        }

        start.assign(far);

        const current = vec4(lost, lit, glow, bankThrough.oneMinus()).toVar();

        const resolved =
          history && source
            ? history.resolve(
                source,
                direction,
                far,
                near,
                current,
                glowing,
                REACH,
                DEPTH
              )
            : current;

        // SAFETY: a storage texture's written by cell (ivec3); the types
        // only know of reading one by where (vec3).
        write = storageTexture3D(
          volume,
          ivec3(int(x), int(y), i) as any,
          vec4(resolved.rg.mul(glowing), resolved.ba)
        );
        write.toStack();
      });
    })().compute(columns * rows);

  let pass: ComputeNode | null = null;
  let compiled: Promise<void> | null = null;
  let ready = false;

  // The view the volume was last filled for, about its own eye, and how far
  // the eye's come since: with the camera moving it's filled every other
  // frame (frame/runFrame.ts), and read between as it lay from there.
  const filled = uniform(new Matrix4());
  const moved = uniform(new Vector3());
  const eyeThen = new Vector3();

  /**
   * Accumulated between the eye and a point so far along the ray that looks
   * in `direction`: the sun's glow its haze is without and the glow it has
   * (hazeSunlit), the city's light, and what the fog banks take. The cloud march reads it as
   * the opaque scene does, but at its own subpixel and distances. What it
   * leaves out between fills is the air the eye itself has come through.
   */
  function along(direction: Node<"vec3">) {
    const step = filled.mul(vec4(direction, 0)).toVar();
    const start = filled.mul(vec4(moved, 0)).toVar();

    return (distance: Node<"float">) => {
      const clip = step.mul(distance).add(start);

      const uv = clip.xy.div(max(clip.w, 1e-4)).mul(vec2(0.5, -0.5)).add(0.5);

      const away = direction.mul(distance).add(moved).length();
      const fraction = min(away, REACH).div(REACH);
      const w = near.greaterThan(0).select(fraction.pow(1 / 3), sqrt(fraction));

      // A cell holds the sum to its far side. Before the first such boundary
      // the sum grows from nothing at the eye. There are no mipmaps.
      return shown
        .sample(vec3(uv, w.sub(0.5 / DEPTH)))
        .level(float(0))
        .mul(min(w.mul(DEPTH), 1));
    };
  }

  return {
    along,
    invalidate() {
      history?.invalidate();
    },
    inspect() {
      return {
        grid: [columns, rows, DEPTH],
        lights: local.grid.count,
        moving: local.grid.moving,
        history: history?.weight.value,
        walls: local.grid.walls.length,
        banks: banks.density.value.toArray(),
        ready,
      };
    },
    get dynamic() {
      return scatter && local.refresh;
    },
    /** The sun's glow in lit haze, of its own: 1 as it is, more for shafts. */
    rays: uniform(askedRays()),

    /**
     * Of the sun's glow in a pixel's haze, what's lost to shadow, and what's
     * there, as light: `depth` is the scene's depth texture node.
     * And `glow`, the city's light summed over it by night, for airGlow.
     */
    sample(depth) {
      const sceneDepth = depth.sample(screenUV).r.toVar();
      const view = getViewPosition(screenUV, sceneDepth, projectionInverse);
      const sky = sceneDepth.greaterThanEqual(0.99999);
      const direction = normalize(cameraWorld.mul(vec4(view, 0)).xyz);
      const read = along(direction)(sky.select(float(REACH), view.length()));

      // No haze is drawn around a followed vehicle; none to take back.
      const world = cameraWorld.mul(vec4(view, 1)).xyz;

      // Under a deck too: the deck's in the shadow map (./cloudLight.ts).
      const cleared = sky
        .or(clearRadius.equal(0))
        .select(float(1), outsideClearing(world));

      return {
        sky,
        fog: read.a.mul(cleared),
        direction,
        lost: read.r.mul(cleared),
        lit: read.g.mul(cleared),
        // The sky's own is the backdrop's under ?off=airsky.
        glow: read.b.mul(
          switchedOff("airsky") ? sky.select(float(0), cleared) : cleared
        ),
      };
    },

    /** Asked each frame, filled for it or not: where the eye is now. */
    follow() {
      moved.value.subVectors(camera.position, eyeThen);
    },

    /**
     * Fills the volume for this frame's camera. `sceneDepth` is the scene
     * pass's depth texture, `width` and `height` its size. False until it's
     * being filled.
     */
    update(
      renderer: WebGPURenderer,
      sceneDepth: Texture,
      width: number,
      height: number
    ) {
      if (!pass) {
        // The sun's map is made when its shadow's first drawn; until then
        // the volume's empty, and the haze unshaded.
        const sunDepth = sunLight.shadow.map?.depthTexture ?? null;

        if (hills && !sunDepth) return false;

        groundDepth = hills ? texture(sceneDepth) : null;
        pass = build(hills ? sunDepth : null, groundDepth);
      }

      if (groundDepth) groundDepth.value = sceneDepth;

      depthSize.value.set(width, height);
      dense.value = banks.density.value.lengthSq() > 0 ? 1 : 0;
      near.value =
        scatter && local.active.value && !switchedOff("nearair") ? 1 : 0;

      // Compiled in the background: three dispatches a compute pass
      // whether its pipeline's ready or not (see pipelines.ts).
      if (!ready) {
        compiled ??= track(renderer.compileComputeAsync(pass)).then(() => {
          ready = true;
        });

        return false;
      }

      if (history && source && write && alternate) {
        history.prepare(!!near.value, local.grid.moving, banks.density.value);
        source.value = shown.value;
        const target = source.value === volume ? alternate : volume;
        write.value = target;
        computeWithFrame(renderer, pass);
        shown.value = target;
        history.accept(!!near.value, local.grid.moving, banks.density.value);
      } else computeWithFrame(renderer, pass);

      filled.value.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse
      );
      eyeThen.copy(camera.position);
      moved.value.set(0, 0, 0);

      return true;
    },

    dispose() {
      pass?.dispose();
      volume.dispose();
      alternate?.dispose();
    },
  };
}
