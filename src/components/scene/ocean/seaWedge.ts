import { type Camera, Matrix4, PerspectiveCamera, Vector3 } from "three/webgpu";

// The sea's mesh is a disc of rings about the camera, out past the horizon
// every way: wherever the camera turns there's sea under the view. But a
// view takes in a wedge of it, a quarter or so, and every vertex of the
// rest was having its waves, shelter and wind worked out each frame to be
// thrown away off screen. So the disc's triangles are kept a slice at a
// time (../ocean/Ocean.tsx), and only the slices the view can see are drawn.

/**
 * The view's taken to be this much wider and taller than it is: a wave's
 * height lifts the sea into view a little before its level does.
 */
const MARGIN = 1.1;

/**
 * The farthest the waves carry a point of the sea sideways, m, with room to
 * spare: the wedge is this much wider either side, where the view begins.
 */
const DRIFT = 15;

/**
 * With the camera this low over the water, m, or the sea in view this near
 * it along the water, the whole disc's drawn: that close, the waves' own
 * height and reach are as big as the view.
 */
const LOW = 20;
const NEAR = 60;

/**
 * A corner of the view that looks down by less than this (its fall in a
 * metre along it) is taken to reach the horizon: 3°.
 */
const HORIZON = 0.05;

/** A wedge of the disc about the camera: azimuths atan2(z, x), radians. */
export interface Wedge {
  centre: number;
  /** Half its width; π or more is the whole disc. */
  half: number;
}

const WHOLE: Wedge = { centre: 0, half: Math.PI };

const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

const rays = CORNERS.map(() => new Vector3());
const forward = new Vector3();
const nadir = new Vector3();
const clip = new Matrix4();

/**
 * The disc below the eye that cannot reach the bottom of the frame.
 * The lower clip plane (w + y >= 0) passes through the eye. Even a crest
 * lifted and carried toward that plane by the full displacement must
 * still be below it. Earth curvature can only lower the water further.
 */
export function hiddenRadius(
  camera: Camera,
  level: number,
  displacement: number
) {
  if (!(camera instanceof PerspectiveCamera)) return 0;
  const height = camera.matrixWorld.elements[13] - level - displacement;

  if (height <= 0) return 0;

  const { elements: e } = clip.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse
  );

  const up = e[7] + e[5];

  if (up <= 0) return 0;
  const across = Math.hypot(e[3] + e[1], e[11] + e[9]);

  return Math.max(0, (height * up) / Math.max(across, 1e-6) - displacement);
}

/** No water in `camera`'s view can be nearer than this, m. */
export function nearestWater(
  camera: Camera,
  level: number,
  displacement: number
) {
  const height = camera.matrixWorld.elements[13] - level - displacement;

  return height > 0
    ? Math.hypot(height, hiddenRadius(camera, level, displacement))
    : 0;
}

/** Water's looked for in steps out from the camera, each this much further. */
const STRIDE = 1.25;

/** No further than this, m. */
const FARTHEST = 20000;

/**
 * How near `camera`'s view comes to any sea at height `level`, m, at least:
 * what's between isn't, by `within` (as in `seaInView`). The camera's
 * matrices are taken as they stand.
 */
export function nearestSea(
  camera: Camera,
  level: number,
  within: (x0: number, z0: number, x1: number, z1: number) => boolean
) {
  const start = nearestWater(camera, level, DRIFT);
  const height = camera.matrixWorld.elements[13] - level;
  const wedge = start > 0 && seaWedge(camera, level);

  // All round, or at the water: there's no telling it apart by the way.
  if (!wedge || wedge.half >= Math.PI / 2) return start;

  const [x, z] = [
    camera.matrixWorld.elements[12],
    camera.matrixWorld.elements[14],
  ];

  const ways = [-1, -0.5, 0, 0.5, 1].map((k) => wedge.centre + k * wedge.half);
  // Between two of the ways the arc bulges past their ends.
  const bulge = 1 / Math.cos(wedge.half / 4);

  let from = Math.sqrt(Math.max(start * start - height * height, 0));

  for (from = Math.max(from, 1); from < FARTHEST; from *= STRIDE) {
    const reach = [from, from * STRIDE * bulge];
    const xs = ways.flatMap((way) => reach.map((r) => x + Math.cos(way) * r));
    const zs = ways.flatMap((way) => reach.map((r) => z + Math.sin(way) * r));

    if (
      within(
        Math.min(...xs) - DRIFT,
        Math.min(...zs) - DRIFT,
        Math.max(...xs) + DRIFT,
        Math.max(...zs) + DRIFT
      )
    )
      break;
  }

  return Math.max(start, Math.hypot(from, height));
}

/** How far the origin is from the segment a–b, in the plane. */
function fromSegment(ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const length = dx * dx + dz * dz;
  const t = length > 0 ? -(ax * dx + az * dz) / length : 0;
  const s = Math.min(Math.max(t, 0), 1);

  return Math.hypot(ax + dx * s, az + dz * s);
}

/**
 * The wedge of a level sea at height `level` that `camera`'s view takes in,
 * as seen from over the camera: null where it sees none of it (looking up
 * from well above the water). The camera's matrices are taken as they
 * stand.
 */
export function seaWedge(camera: Camera, level: number): Wedge | null {
  if (!(camera instanceof PerspectiveCamera)) return WHOLE;

  const height = camera.position.y - level;

  if (height < LOW) return WHOLE;

  // Straight down, in the camera's own frame: in view, the sea's all round.
  nadir.set(0, -1, 0).transformDirection(camera.matrixWorldInverse);

  const tall = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
  const wide = tall * camera.aspect;

  if (
    nadir.z < 0 &&
    Math.abs(nadir.x) <= -nadir.z * wide * MARGIN &&
    Math.abs(nadir.y) <= -nadir.z * tall * MARGIN
  ) {
    return WHOLE;
  }

  CORNERS.forEach(([x, y], i) => {
    rays[i]
      .set(x * wide * MARGIN, y * tall * MARGIN, -1)
      .transformDirection(camera.matrixWorld);
  });

  camera.getWorldDirection(forward);

  const ahead = Math.atan2(forward.z, forward.x);
  const cos = Math.cos(ahead);
  const sin = Math.sin(ahead);
  let least = Infinity;
  let most = -Infinity;

  // An edge of what's seen of the sea, by the way it lies from the camera:
  // measured from the way the camera faces, where the wedge can't wrap.
  const take = (x: number, z: number) => {
    const turn = Math.atan2(z * cos - x * sin, x * cos + z * sin);

    least = Math.min(least, turn);
    most = Math.max(most, turn);
  };

  rays.forEach((ray, i) => {
    const next = rays[(i + 1) % rays.length];

    // A corner that looks down meets the sea.
    if (ray.y < 0) take(ray.x, ray.z);

    // Along an edge from a corner that does to one that doesn't, the sea
    // runs out to the horizon: the last of it lies where the edge is level.
    if (ray.y < 0 !== next.y < 0) {
      const t = ray.y / (ray.y - next.y);

      take(ray.x + (next.x - ray.x) * t, ray.z + (next.z - ray.z) * t);
    }
  });

  if (least > most) return null;

  // Where the view begins on the water: along its lower edge, between the
  // two corners that look down the steepest.
  const [a, b] = [rays[0], rays[1]];

  const nearest =
    a.y < 0 && b.y < 0
      ? fromSegment(
          (a.x / -a.y) * height,
          (a.z / -a.y) * height,
          (b.x / -b.y) * height,
          (b.z / -b.y) * height
        )
      : 0;

  if (nearest < NEAR) return WHOLE;

  return {
    centre: ahead + (least + most) / 2,
    half: (most - least) / 2 + Math.asin(Math.min(DRIFT / nearest, 1)),
  };
}

/**
 * Whether `camera`'s view takes in any sea at height `level`: `within`
 * says whether there's any in a box of the map (x and z, least then most).
 * Where the view runs out to the horizon there's taken to be: it's the sea
 * all round. Only a view that looks down on a patch of land sees none. The
 * camera's matrices are taken as they stand.
 */
export function seaInView(
  camera: Camera,
  level: number,
  within: (x0: number, z0: number, x1: number, z1: number) => boolean
) {
  if (!(camera instanceof PerspectiveCamera)) return true;

  const height = camera.position.y - level;

  if (height < LOW) return true;

  const tall = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
  const wide = tall * camera.aspect;
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;

  for (const [i, [x, y]] of CORNERS.entries()) {
    const ray = rays[i]
      .set(x * wide * MARGIN, y * tall * MARGIN, -1)
      .transformDirection(camera.matrixWorld);

    // Level or looking up, or as good as: out to the horizon.
    if (ray.y > -HORIZON) return true;

    const t = height / -ray.y;
    const px = camera.position.x + ray.x * t;
    const pz = camera.position.z + ray.z * t;

    x0 = Math.min(x0, px);
    z0 = Math.min(z0, pz);
    x1 = Math.max(x1, px);
    z1 = Math.max(z1, pz);
  }

  return within(x0 - DRIFT, z0 - DRIFT, x1 + DRIFT, z1 + DRIFT);
}

/**
 * The slices of a disc of `segments` (slice s from s to s + 1 of them round
 * from +x toward +z) that cover `wedge`, with one to spare either side:
 * `count` of them from `start` on round, which may run past the last and on
 * from the first. None for no wedge.
 */
export function wedgeSlices(wedge: Wedge | null, segments: number) {
  if (!wedge) return { start: 0, count: 0 };

  const step = (2 * Math.PI) / segments;
  const from = Math.floor((wedge.centre - wedge.half) / step) - 1;
  const to = Math.ceil((wedge.centre + wedge.half) / step) + 1;

  if (to - from >= segments) return { start: 0, count: segments };

  return {
    start: ((from % segments) + segments) % segments,
    count: to - from,
  };
}
