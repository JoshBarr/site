import { useRef } from "react";
import { type RootState, useFrame, useThree } from "@react-three/fiber";
import {
  type Camera,
  type DirectionalLight,
  Frustum,
  Matrix4,
  Object3D,
  Vector3,
} from "three/webgpu";
import {
  midShadowCasters,
  midShadowLight,
  NEAR_SHADOW_LAYER,
  nearShadowClip,
  nearShadowLight,
  SHADOW_MAP_SIZE,
  sunDirection,
} from "../environment";
import { exposeForCost } from "../cost";
import { stagger } from "../stagger";
import { switchedOff } from "../stats";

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
 * sway and tiles streaming in. A tenth of a second's lag doesn't show.
 */
const REFRESH = 0.1;

/**
 * Coarser than this, m a texel, a rotor's blades are a texel or two wide in
 * the map and their shadows on screen a pixel, so a restless caster no longer
 * needs a render every frame: REFRESH does. From afar the map takes in West
 * Wind or Mill Creek, and re-rendering it each frame cost about 0.5 ms.
 */
const RESTLESS_TEXEL = 1.5;

/** How far a restless caster's parts reach from its base point, m. */
const RESTLESS_REACH = 200;

exposeForCost({
  shadows: { near: nearShadowLight.shadow, mid: midShadowLight.shadow },
});

/** Casters that move every frame (turbine rotors), as world base points. */
const restless = new Set<readonly [number, number, number][]>();

/** Keeps the near map re-rendering every frame while any of these are in it. */
export function addRestlessCasters(
  points: readonly [number, number, number][]
) {
  restless.add(points);

  return () => {
    restless.delete(points);
  };
}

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
function shadowFrustum(light: DirectionalLight, out: Frustum) {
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

/**
 * The near shadow map's view, as last fitted, into `out`: casters outside it
 * needn't be drawn into the map at all.
 */
export function nearShadowFrustum(out: Frustum) {
  return shadowFrustum(nearShadowLight, out);
}

/** The mid shadow map's view, as last fitted, into `out`. */
export function midShadowFrustum(out: Frustum) {
  return shadowFrustum(midShadowLight, out);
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
  bottom: boolean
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
  const keep = (extent / 2) * (1 - KEEP_IN);

  if (bottom) keepIn(centre, footprint[BOTTOM], keep);
  keepIn(centre, aim, keep);

  return { width: maxX - minX, height: maxY - minY };
}

/** Rounds a light-space centre to steps of `step`. */
function snap(centre: Vector3, step: number) {
  centre.x = Math.round(centre.x / step) * step;
  centre.y = Math.round(centre.y / step) * step;
}

/** Steps `wanted` up to the next of `step`'s powers. */
const stepped = (wanted: number, step: number) =>
  step ** Math.ceil(Math.log(wanted) / Math.log(step));

/**
 * Aims a stand-in light along the sun at a light-space centre, its map
 * `extent` across, and asks for it to be re-rendered.
 */
function aimLight(light: DirectionalLight, centre: Vector3, extent: number) {
  const half = extent / 2;
  const texel = extent / SHADOW_MAP_SIZE;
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
  // About 30 cm of depth bias, and a texel and a half along the normal.
  shadow.bias = -0.3 / (reach * 2);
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

/** Whether a map's fit differs from `last`'s, as it was last rendered. */
function refits(last: Fit, extent: number, centre: Vector3) {
  return !(
    extent === last.extent &&
    centre.equals(last.centre) &&
    sunDirection.value.equals(last.sun)
  );
}

/**
 * Whether a map that wants rendering may be, this frame: the first time,
 * at once; after that when it's its turn among the frame's occasional work
 * (../stagger.ts), a frame on at the soonest. Until then the map and its
 * fit stay as they were, and what's read from it is as right as it was.
 */
function mayRender(last: Fit, job: "near" | "mid") {
  return last.extent === 0 || stagger.ask(job);
}

/** `last` takes the fit it's now rendered with. */
function rendered(last: Fit, extent: number, centre: Vector3) {
  last.extent = extent;
  last.centre.copy(centre);
  last.sun.copy(sunDirection.value);
  last.sinceRender = 0;
}

/**
 * Whether a restless caster is in the square `half` either side of the
 * light-space centre. Projected along the sun, a caster's shadow falls where
 * it is in the light's view.
 */
function restlessIn(centre: Vector3, half: number) {
  for (const points of restless) {
    for (const [x, y, z] of points) {
      point.set(x, y, z).applyMatrix4(inverse);

      if (
        Math.abs(point.x - centre.x) < half + RESTLESS_REACH &&
        Math.abs(point.y - centre.y) < half + RESTLESS_REACH
      ) {
        return true;
      }
    }
  }

  return false;
}

const aim = new Vector3();
const nearCentre = new Vector3();
const midCentre = new Vector3();

/**
 * Fits the shadow maps that follow the view. The near map's square is
 * sized to how far away what the camera looks at is (closer, finer), and
 * put over what's in view, keeping the target and the nearest ground in
 * it; it's re-rendered when the fit changes, every frame while a turbine is
 * in it and the map is fine enough to show its blades, and otherwise every
 * REFRESH seconds. The mid map holds the buildings out past it, as far as
 * what's in view goes or MID_EXTENT, re-rendered when its coarser fit
 * changes or, at most every MID_REFRESH, as its buildings do. Both are
 * aimed along the sun, and each waits its turn to render (../stagger.ts):
 * when the sun moves both want to, and the far map with them.
 */
export function useNearShadow() {
  const controls = useThree((state) => state.controls);
  const near = useRef(newFit());
  const mid = useRef(newFit());
  const midCasters = useRef(-1);

  useFrame(({ camera }, delta) => {
    const nearOff = switchedOff("nearshadow");
    const midOff = switchedOff("midshadow");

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
    camera.updateMatrixWorld();

    if (!nearOff) {
      const wanted = Math.min(
        Math.max(distance * SPAN, MIN_EXTENT),
        MAX_EXTENT
      );

      const extent = stepped(wanted, EXTENT_STEP);
      const texel = extent / SHADOW_MAP_SIZE;

      if (switchedOff("nearfit")) {
        // As it was: on the target, whole texels across the light's view.
        nearCentre.copy(aim);
        snap(nearCentre, texel);
      } else {
        const bottom = placeFootprint(camera, target.y, extent);
        fitOver(nearCentre, aim, extent, bottom);
        snap(nearCentre, extent * CENTRE_STEP);
      }

      const last = near.current;
      last.sinceRender += delta;
      const half = extent / 2;
      // The refresh is asked for a frame ahead, as its turn's a frame coming.
      const ahead = stagger.waits ? delta : 0;

      const due =
        refits(last, extent, nearCentre) || last.sinceRender + ahead >= REFRESH;

      // A rotor's shadow can't wait a turn: every frame, as it was.
      const turning = texel < RESTLESS_TEXEL && restlessIn(nearCentre, half);

      if (turning || (due && mayRender(last, "near"))) {
        rendered(last, extent, nearCentre);
        aimLight(nearShadowLight, nearCentre, extent);
        const { shadow } = nearShadowLight;
        shadow.updateMatrices(nearShadowLight);
        nearShadowClip.value.multiplyMatrices(
          shadow.camera.projectionMatrix,
          shadow.camera.matrixWorldInverse
        );
      }
    }

    if (!midOff) {
      const reach = Math.min(
        Math.max(distance * MID_SPAN, MID_REACH[0]),
        MID_REACH[1]
      );

      const bottom = placeFootprint(camera, target.y, reach);
      const { width, height } = fitOver(midCentre, aim, reach * 2, bottom);

      const extent = stepped(
        Math.min(Math.max(width, height, MIN_EXTENT), MID_EXTENT),
        MID_EXTENT_STEP
      );

      fitOver(midCentre, aim, extent, bottom);
      snap(midCentre, extent * MID_CENTRE_STEP);

      const last = mid.current;
      last.sinceRender += delta;

      const casters =
        midShadowCasters.version !== midCasters.current &&
        last.sinceRender >= MID_REFRESH;

      const due = refits(last, extent, midCentre) || casters;

      if (due && mayRender(last, "mid")) {
        midCasters.current = midShadowCasters.version;
        rendered(last, extent, midCentre);
        aimLight(midShadowLight, midCentre, extent);
      }
    }
  });
}
