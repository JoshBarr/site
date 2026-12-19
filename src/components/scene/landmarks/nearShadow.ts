import { VIEW_PRIORITY } from "../frameOrder";
import { canMultiDraw } from "../multiDraw";
import { VIRTUAL } from "../vsm/receiver";
import { SIDE, WORLD } from "../vsm/pages";
import { useLayoutEffect, useMemo, useRef } from "react";
import { type RootState, useFrame, useThree } from "@react-three/fiber";
import {
  type Camera,
  type DirectionalLight,
  Frustum,
  Matrix4,
  Object3D,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import {
  CSM,
  LIVE_SHADOWS,
  NEAR_SHADOW_LAYER,
  SHADOW_MAP_SIZE,
  SPLIT_CASTERS,
} from "../environment";
import type { TurbineFarm } from "./WindTurbines";

import {
  available,
  followVehicle,
  getSnapshot,
  setCut,
  stop,
  subject,
} from "../follow/store";
import { useRenderer } from "../renderer";
import { bindingsFor } from "../lighting/bindings";
import { castersFor, type Casters } from "./liveShadow";
import {
  rotorSpan,
  snapMargin,
  stableCentre,
  stableExtent,
  trackingSpan,
} from "./cascades";
import { completedLoads } from "../loading";
import { exposeForCost } from "../cost";
import { scheduleFor } from "../stagger";
import { watchView } from "../frame/viewHistory";
import { addSwitch, switchedOff } from "../stats";

/** The near map spans this many times the camera's distance to its target. */
const SPAN = 2.5;
const MIN_EXTENT = 1200;
const MAX_EXTENT = 16000;

/** Extents snap to steps of this ratio, so the map doesn't swim on zoom. */
const EXTENT_STEP = 2 ** 0.25;

/**
 * The near square's centre moves in steps of this share of it, so turning
 * the view (which moves what's in it) refits the map now and then, not
 * every frame. Whole texels, so still shadows hold still.
 */
const CENTRE_STEP = 1 / 16;

/**
 * How far into the near square the target and the nearest ground in view
 * are kept, of half of it, when the square's put over the rest of the view.
 */
const KEEP_IN = 0.15;

/**
 * The mid map takes in what's in view this many times the camera's distance
 * to its target away, within MID_REACH, and it's at most MID_EXTENT across.
 */
const MID_SPAN = 8;
const MID_REACH = [4000, 14000] as const;
const MID_EXTENT = 16000;

/** The mid map's extents and steps, coarser: it re-renders as they change. */
const MID_EXTENT_STEP = 2 ** 0.5;
const MID_CENTRE_STEP = 1 / 8;

/**
 * With its fit unchanged, the mid map re-renders at most this often, s, as
 * building tiles come and go.
 */
const MID_REFRESH = 0.5;

/**
 * With the fit unchanged, re-render this often, s, for buses, trains, tree
 * sway, turbine rotors, the Bucket Fountain's buckets and tiles streaming
 * in. A tenth of a second's lag doesn't show. (Rotors and buckets had the
 * map re-rendered every frame while in it, until 2026-12-02: 1.2–1.4 ms a
 * frame, whether a low moon's stretched square took in a ridge's turbines
 * from the city or the view was up close, for blade shadows that at 10 Hz
 * look acceptable.)
 */
const REFRESH = 0.1;

const dynamic = { on: LIVE_SHADOWS };

if (LIVE_SHADOWS) addSwitch("Live shadows", dynamic);

/** Puts an object's meshes into the near shadow map, casting and receiving. */
export function castsNearShadow(object: Object3D) {
  object.traverse((child) => {
    child.layers.enable(NEAR_SHADOW_LAYER);
    child.castShadow = true;
    child.receiveShadow = true;
  });
}

const shadowView = new Matrix4();

/** A stand-in light's map's view, as last fitted, into `out`. */
export function casterFrustum(light: DirectionalLight, out: Frustum) {
  const { shadow } = light;
  shadow.updateMatrices(light);
  shadowView.multiplyMatrices(
    shadow.camera.projectionMatrix,
    shadow.camera.matrixWorldInverse
  );

  return out.setFromProjectionMatrix(
    shadowView,
    shadow.camera.coordinateSystem
  );
}

const target = new Vector3();
const basis = new Matrix4();
const inverse = new Matrix4();
const point = new Vector3();
const ray = new Vector3();
const ORIGIN = new Vector3();
const UP = new Vector3(0, 1, 0);

/** The view's corners and the middles of its top and bottom edges. */
const EDGES = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
  [0, -1],
  [0, 1],
] as const;

/** Where the middle of the view's bottom edge is, in EDGES. */
const BOTTOM = 4;

const footprint = EDGES.map(() => new Vector3());

/**
 * Where the view meets the level ground through `ground` (its y), out to
 * `reach` across it from the camera, into `footprint` in light space: each
 * of EDGES's rays where it lands, or where it's that far out if it lands
 * further or not at all. Whether the bottom ray landed within reach.
 */
function placeFootprint(camera: Camera, ground: number, reach: number) {
  const { position } = camera;
  let bottom = false;

  EDGES.forEach(([x, y], i) => {
    ray.set(x, y, 0.5).unproject(camera).sub(position).normalize();
    const across = Math.hypot(ray.x, ray.z);
    const t = (ground - position.y) / ray.y;
    const out = footprint[i];

    if (t > 0 && t * across <= reach) {
      out.copy(ray).multiplyScalar(t).add(position);

      if (i === BOTTOM) bottom = true;
    } else if (across > 1e-6) {
      out.set(ray.x / across, 0, ray.z / across).multiplyScalar(reach);
      out.x += position.x;
      out.y = ground;
      out.z += position.z;
    } else {
      out.set(position.x, ground, position.z);
    }

    out.applyMatrix4(inverse);
  });

  return bottom;
}

/** A light-space point nudged to the nearest that keeps `p` in by `keep`. */
function keepIn(centre: Vector3, p: Vector3, keep: number) {
  centre.x = Math.min(Math.max(centre.x, p.x - keep), p.x + keep);
  centre.y = Math.min(Math.max(centre.y, p.y - keep), p.y + keep);
}

/**
 * The square `extent` across over the footprint, in light space into
 * `centre` (z: the target's depth): the middle of what's in view, moved as
 * little as keeps the nearest ground in view and then the target well in.
 */
function fitOver(
  centre: Vector3,
  aim: Vector3,
  extent: number,
  bottom: boolean,
  step = 0
) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of footprint) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  centre.set((minX + maxX) / 2, (minY + maxY) / 2, aim.z);
  // Leave room for the full snapping error on the coarser grid too.
  const margin = Math.max((extent / 2) * KEEP_IN, snapMargin(step));
  const keep = extent / 2 - margin;

  if (bottom) keepIn(centre, footprint[BOTTOM], keep);
  keepIn(centre, aim, keep);

  return { width: maxX - minX, height: maxY - minY };
}

/**
 * A map's centre moves along the sun in steps of this share of its extent.
 * Its depth is the target's, which changes with every frame of a walk, a
 * pan or a followed vehicle, and a fit that differed in depth alone
 * re-rendered the map: the steps across saved nothing unless the target
 * stood still (orbiting, which is all they were measured by), and walking,
 * the near and mid maps were each due every frame. The light stands the
 * extent and 2 km back from the centre and sees as far again past it, so
 * an eighth of the extent either way is well inside what it takes in.
 * ?off=depthstep for the depth as it falls.
 */
const DEPTH_STEP = 1 / 4;

/** The step in depth for a map `extent` across: 0 for none. */
const depthStep = (extent: number) =>
  switchedOff("depthstep") ? 0 : extent * DEPTH_STEP;

/**
 * Rounds a light-space centre to steps of `step` across, and of `depth`
 * along the light where that's given.
 */
export function snap(centre: Vector3, step: number, depth = 0) {
  centre.x = Math.round(centre.x / step) * step;
  centre.y = Math.round(centre.y / step) * step;

  if (depth > 0) centre.z = Math.round(centre.z / depth) * depth;
}

/** Steps `wanted` up to the next of `step`'s powers. */
const stepped = (wanted: number, step: number) =>
  step ** Math.ceil(Math.log(wanted) / Math.log(step));

/**
 * Aims a stand-in light along the sun at a light-space centre, its map
 * `extent` across, and asks for it to be re-rendered.
 */
function aimLight(
  { sunDirection, liveShadowLight }: Casters,
  light: DirectionalLight,
  centre: Vector3,
  extent: number
) {
  const half = extent / 2;
  const texel = extent / light.shadow.mapSize.x;
  point.copy(centre).applyMatrix4(basis);

  // Far enough back to take in everything the square spans, hills and all.
  const reach = extent + 2000;
  light.position.copy(sunDirection.value).multiplyScalar(reach).add(point);
  light.target.position.copy(point);
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();

  const shadow = light.shadow;
  Object.assign(shadow.camera, {
    left: -half,
    right: half,
    top: half,
    bottom: -half,
    near: 1,
    far: reach * 2,
  });
  shadow.camera.updateProjectionMatrix();
  // One texel of depth bias for foreground details, 30 cm elsewhere.
  shadow.bias = -(light === liveShadowLight ? texel : 0.3) / (reach * 2);
  shadow.normalBias = texel * 1.5;
  shadow.needsUpdate = true;
}

/** Whether the default controls orbit a target, as CameraControls do. */
export function orbits(
  controls: RootState["controls"]
): controls is NonNullable<RootState["controls"]> & {
  getTarget(out: Vector3): Vector3;
} {
  return (
    !!controls &&
    "getTarget" in controls &&
    controls.getTarget instanceof Function
  );
}

/** One map's fit, as last rendered. */
interface Fit {
  extent: number;
  centre: Vector3;
  sun: Vector3;
  sinceRender: number;
}

const newFit = (): Fit => ({
  extent: 0,
  centre: new Vector3(),
  sun: new Vector3(),
  sinceRender: Infinity,
});

/** Until admission, the map and the light that produced it stay together. */
function refitReason(
  { sunDirection }: Casters,
  last: Fit,
  extent: number,
  centre: Vector3
) {
  if (!last.extent) return "first";

  if (!sunDirection.value.equals(last.sun)) return "sun";

  return extent !== last.extent || !centre.equals(last.centre) ? "fit" : null;
}

/** `last` takes the fit it's now rendered with. */
function rendered(
  { sunDirection }: Casters,
  last: Fit,
  extent: number,
  centre: Vector3
) {
  last.extent = extent;
  last.centre.copy(centre);
  last.sun.copy(sunDirection.value);
  last.sinceRender = 0;
}

function settle(centre: Vector3, last: Fit, extent: number, step: number) {
  const depth = depthStep(extent);

  if (!CSM || last.extent !== extent) {
    snap(centre, step, depth);

    return;
  }

  centre.x = stableCentre(centre.x, step, last.centre.x);
  centre.y = stableCentre(centre.y, step, last.centre.y);
  centre.z = stableCentre(centre.z, depth, last.centre.z);
}

const aim = new Vector3();
const nearCentre = new Vector3();
const midCentre = new Vector3();
const liveCentre = new Vector3();

// When orbiting a tower base, fit around its hub so the full rotor fits.
const hub = new Vector3();
const groupCentre = new Vector3();
let hubSpan = 128;

function liveFocus(farms: TurbineFarm[]) {
  for (const { positions, model } of farms) {
    for (const [x, y, z] of positions) {
      if (Math.abs(x - target.x) > 48 || Math.abs(z - target.z) > 48) continue;

      if (target.y < y - 20 || target.y > y + model.hubHeight + 48) continue;

      if (CSM) hubSpan = rotorSpan(model.rotorRadius, model.overhang);

      return hub.set(x, y + model.hubHeight, z);
    }
  }

  return target;
}

// Freeze the square and the set of casters together until the near map
// is replaced. A followed ship can need a larger square than a rotor.
function fitLive(
  casters: Casters,
  eye: Vector3,
  nearExtent: number,
  farms: TurbineFarm[],
  delta: number
) {
  const {
    nearShadowLight,
    liveShadowLight,
    liveBounds,
    clearRadius,
    clearAround,
    liveRegion,
    movingBounds,
    beginLiveFrame,
  } = casters;

  const refresh = nearShadowLight.shadow.needsUpdate;
  const tracking = clearRadius.value > 0;

  let focus = tracking
    ? clearAround.value
    : refresh
      ? liveFocus(farms)
      : target;

  let extent = tracking
    ? CSM
      ? trackingSpan(subject.length, subject.speed)
      : Math.max(128, subject.length * 1.5 + 32)
    : focus === hub
      ? hubSpan
      : 128;

  if (SPLIT_CASTERS) {
    const span = movingBounds.take(groupCentre, nearExtent, eye);

    if (refresh && span && focus === target) {
      focus = groupCentre;
      extent = span;
    }
  }

  const close =
    dynamic.on &&
    (focus === groupCentre ||
      eye.distanceTo(focus) < Math.max(400, extent * 3));

  liveRegion.begin(refresh, focus, close ? extent / 2 : 0);

  if (refresh) {
    if (close) {
      liveCentre.copy(focus).applyMatrix4(inverse);
      snap(liveCentre, extent / liveShadowLight.shadow.mapSize.x);
      aimLight(casters, liveShadowLight, liveCentre, extent);
      liveShadowLight.shadow.updateMatrices(liveShadowLight);
      liveBounds.value.set(
        ((liveCentre.x - nearCentre.x) * 2) / nearExtent,
        ((liveCentre.y - nearCentre.y) * 2) / nearExtent,
        0
      );
    }
  }

  beginLiveFrame(
    refresh ? (close ? extent / nearExtent : 0) : null,
    delta,
    refresh,
    focus === groupCentre && eye.distanceTo(focus) > 400
  );
}

/**
 * Fits the shadow maps that follow the view. The near map's square is
 * sized to how far away what the camera looks at is (closer, finer), and
 * put over what's in view, keeping the target and the nearest ground in
 * it. Refit immediately, otherwise refresh according to movement and
 * streaming (at REFRESH with ?csm=off). The mid map holds the buildings
 * out past it, as far as what's in view goes or MID_EXTENT. It updates
 * when its fit changes or, at most every MID_REFRESH, as its buildings
 * do. Both follow the sun and wait their turn to render (../stagger.ts):
 * when the sun moves both want to, and the far map with them.
 */
export function useNearShadow(farms: TurbineFarm[]) {
  const renderer = useRenderer();
  const state = castersFor(renderer);
  const { sunIntensity } = bindingsFor(renderer);

  const {
    nearShadowLight,
    midShadowLight,
    liveShadowLight,
    sunDirection,
    clearRadius,
    liveRegion,
    beginLiveFrame,
    movingBounds,
    nearActivity,
    nearShadowClip,
  } = state;

  useLayoutEffect(() => {
    exposeForCost({
      follow: {
        available,
        followVehicle,
        getSnapshot,
        setCut,
        stop,
        subject,
        liveRegion,
        clearRadius,
        split: SPLIT_CASTERS,
      },
      liveShadows: dynamic,
      shadows: {
        near: nearShadowLight.shadow,
        mid: midShadowLight.shadow,
        live: liveShadowLight.shadow,
      },
    });
  }, [
    nearShadowLight,
    midShadowLight,
    liveShadowLight,
    liveRegion,
    clearRadius,
  ]);
  const controls = useThree((state) => state.controls);
  const eye = useThree((state) => state.camera);
  const schedule = scheduleFor(eye);
  const view = useMemo(() => watchView(eye), [eye]);
  const near = useRef(newFit());
  const mid = useRef(newFit());
  const liveEnabled = useRef(dynamic.on);

  // Fit the resolved camera before any live or cached casters are packed.
  useFrame(({ camera, gl }, delta) => {
    // A moon below the horizon still moves every tick. Retire the fits so
    // both maps refresh immediately on the first frame with direct light.
    if (sunIntensity.value === 0) {
      near.current.extent = mid.current.extent = 0;
      nearShadowLight.shadow.needsUpdate = false;
      midShadowLight.shadow.needsUpdate = false;

      if (LIVE_SHADOWS) {
        liveRegion.begin(true, target, 0);
        beginLiveFrame(0);
      }

      return;
    }

    const nearOff = switchedOff("nearshadow");

    const midOff =
      (VIRTUAL && gl instanceof WebGPURenderer && canMultiDraw(gl)) ||
      switchedOff("midshadow");

    if (LIVE_SHADOWS && nearOff) {
      liveRegion.begin(true, target, 0);
      beginLiveFrame(0);
    }

    if (nearOff && midOff) return;

    if (orbits(controls)) {
      controls.getTarget(target);
    } else {
      camera.getWorldDirection(target).multiplyScalar(1000);
      target.add(camera.position);
    }

    const distance = camera.position.distanceTo(target);
    const toward = sunDirection.value;
    basis.lookAt(toward, ORIGIN, UP);
    inverse.copy(basis).invert();
    aim.copy(target).applyMatrix4(inverse);

    if (!nearOff) {
      const wanted = Math.min(
        Math.max(distance * SPAN, MIN_EXTENT),
        MAX_EXTENT
      );

      const last = near.current;

      const extent = CSM
        ? stableExtent(wanted, EXTENT_STEP, last.extent)
        : stepped(wanted, EXTENT_STEP);

      const texel = extent / SHADOW_MAP_SIZE;

      if (switchedOff("nearfit")) {
        // World tags require whole pages even with footprint fitting off.
        nearCentre.copy(aim);
        snap(nearCentre, WORLD && VIRTUAL ? extent / SIDE : texel);
      } else {
        const bottom = placeFootprint(camera, target.y, extent);
        fitOver(nearCentre, aim, extent, bottom);
        settle(nearCentre, last, extent, extent * CENTRE_STEP);
      }

      last.sinceRender += delta;
      // The refresh is asked for a frame ahead, as its turn's a frame coming.
      const ahead = schedule.waits ? delta : 0;

      if (SPLIT_CASTERS)
        movingBounds.updateView(
          nearActivity.viewChanged(
            camera.matrixWorldInverse,
            camera.projectionMatrix
          ),
          delta
        );

      const casters = schedule.dirty("near");

      const refresh =
        CSM && !casters
          ? nearActivity.interval(
              camera.matrixWorldInverse,
              camera.projectionMatrix,
              completedLoads(),
              clearRadius.value > 0
            )
          : REFRESH;

      // Acknowledge a follow cut on this fit, independently of the sea
      // and cloud histories.
      const mode = CSM && liveEnabled.current !== dynamic.on ? "mode" : null;
      const timed = last.sinceRender + ahead >= refresh;

      const reason =
        view.change() ??
        refitReason(state, last, extent, nearCentre) ??
        mode ??
        (timed ? (casters ? "casters" : "activity") : null);

      if (reason && schedule.ask("near", reason)) {
        liveEnabled.current = dynamic.on;

        if (CSM)
          nearActivity.rendered(
            camera.matrixWorldInverse,
            camera.projectionMatrix,
            completedLoads()
          );
        rendered(state, last, extent, nearCentre);
        aimLight(state, nearShadowLight, nearCentre, extent);
        const { shadow } = nearShadowLight;
        shadow.updateMatrices(nearShadowLight);
        nearShadowClip.value.multiplyMatrices(
          shadow.camera.projectionMatrix,
          shadow.camera.matrixWorldInverse
        );
        view.accept();
      }

      if (LIVE_SHADOWS)
        fitLive(state, camera.position, last.extent, farms, delta);
    }

    if (!midOff) {
      const reach = Math.min(
        Math.max(distance * MID_SPAN, MID_REACH[0]),
        MID_REACH[1]
      );

      const bottom = placeFootprint(camera, target.y, reach);
      const { width, height } = fitOver(midCentre, aim, reach * 2, bottom);

      const last = mid.current;
      const wanted = Math.min(Math.max(width, height, MIN_EXTENT), MID_EXTENT);

      const extent = CSM
        ? stableExtent(wanted, MID_EXTENT_STEP, last.extent)
        : stepped(wanted, MID_EXTENT_STEP);

      const step = extent * MID_CENTRE_STEP;
      fitOver(midCentre, aim, extent, bottom, CSM ? step : 0);
      settle(midCentre, last, extent, step);

      last.sinceRender += delta;

      const casters = schedule.dirty("mid") && last.sinceRender >= MID_REFRESH;

      const reason =
        refitReason(state, last, extent, midCentre) ??
        (casters ? "casters" : null);

      if (reason && schedule.ask("mid", reason)) {
        rendered(state, last, extent, midCentre);
        aimLight(state, midShadowLight, midCentre, extent);
      }
    }
  }, VIEW_PRIORITY);
}
