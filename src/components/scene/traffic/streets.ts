import {
  Box3,
  Group,
  Mesh,
  Material,
  BufferGeometry,
  Float32BufferAttribute,
  Frustum,
  Sphere,
  Vector3,
} from "three/webgpu";
import { VERTICAL_SCALE } from "../terrain/scale";

export interface Street {
  seed: number;
  start: number;
  length: number;
  width: number;
  one: boolean;
  rows: number[];
}

interface Section {
  x: number;
  z: number;
  dx: number;
  dz: number;
  left: number;
  y: number;
  right: number;
  s: number;
}

interface Driver {
  length: number;
  path: Section[];
  speed: number;
  phase: number;
  lane: number;
  tone: number;
}

export function buildStreets(streets: Street[]) {
  const positions: number[] = [],
    marks: number[] = [],
    indices: number[] = [];

  const drivers: Driver[] = [];

  for (const { width, one, rows, seed, start, length } of streets) {
    let state = Math.imul(seed, 0x9e3779b1);

    const random = () =>
      (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;

    const path: Section[] = [];
    let along = start;
    const height = (v: number) => v * 0.01 * VERTICAL_SCALE + 0.19;

    for (let i = 0; i < rows.length; i += 7) {
      const x = rows[i] / 10,
        z = rows[i + 1] / 10,
        dx = rows[i + 2] / 10,
        dz = rows[i + 3] / 10;

      const right = height(rows[i + 4]),
        y = height(rows[i + 5]),
        left = height(rows[i + 6]);

      const prev = path[path.length - 1];

      if (prev) along += Math.hypot(x - prev.x, z - prev.z);
      path.push({ x, z, dx, dz, left, y, right, s: along });
      const n = positions.length / 3;
      positions.push(x - dx, right, z - dz, x, y, z, x + dx, left, z + dz);

      // Constant half-lane coordinate leaves small streets unpainted.
      for (let k = 0; k < 3; k++)
        marks.push(width >= 9 && !one ? k : 0.5, along, 2, 0);

      if (prev)
        indices.push(
          n - 3,
          n,
          n - 2,
          n - 2,
          n,
          n + 1,
          n - 2,
          n + 1,
          n - 1,
          n - 1,
          n + 1,
          n + 2
        );
    }

    if (length < 80) continue;

    // Evenly spaced phases avoid bunching. Fade on approach to street ends.
    const count = Math.floor(
      length / (width >= 10 ? 105 : width >= 9 ? 220 : 680) + random()
    );

    const phase = random(),
      direction = random() < 0.5 ? 1 : -1;

    for (let k = 0; k < count; k++) {
      const sign = one ? 1 : direction * (k % 2 ? -1 : 1);
      drivers.push({
        length,
        path,
        speed: sign * (width >= 9 ? 11 : 7),
        lane: one ? 0 : (sign * 3) / width,
        phase: (phase + k / count) % 1,
        tone: 0.18 + random() * 0.76,
      });
    }
  }

  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("mark", new Float32BufferAttribute(marks, 4));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();

  return { geometry: g, drivers };
}

// (dz, -dx) points left in the scene's east/south frame.
function laneHeight(section: Section, lane: number) {
  const edge = lane > 0 ? section.left : section.right;

  return section.y + Math.abs(lane) * (edge - section.y);
}

const bounds = new Sphere(new Vector3(), 6);

export function placeCars(
  drivers: Driver[],
  seconds: number,
  eye: Vector3,
  view: Frustum,
  place: { length: number; [index: number]: number },
  shape: { [index: number]: number },
  glow: { [index: number]: number },
  lights: number,
  offset = 0
) {
  let n = offset;

  for (const { length, path, speed, phase, lane, tone } of drivers) {
    if (n >= place.length / 4) break;
    const elapsed = (seconds * Math.abs(speed)) / length + phase;
    const s = length * (speed > 0 ? elapsed % 1 : 1 - (elapsed % 1));

    // A shared endpoint belongs to the following tile.
    if (s < path[0].s || s >= path[path.length - 1].s) continue;

    let lo = 0,
      hi = path.length - 1;

    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;

      if (path[mid].s < s) lo = mid;
      else hi = mid;
    }

    const a = path[lo],
      b = path[hi];

    const t = (s - a.s) / (b.s - a.s);
    const x = a.x + (b.x - a.x) * t + lane * (a.dx + (b.dx - a.dx) * t);
    const z = a.z + (b.z - a.z) * t + lane * (a.dz + (b.dz - a.dz) * t);
    const from = laneHeight(a, lane);
    const y = from + (laneHeight(b, lane) - from) * t;
    bounds.center.set(x, y, z);

    if (
      eye.distanceToSquared(bounds.center) > RANGE ** 2 ||
      !view.intersectsSphere(bounds)
    )
      continue;

    const fade = Math.min(
      1,
      s / 14,
      (length - s) / 14,
      (RANGE - eye.distanceTo(bounds.center)) / 200
    );

    place[4 * n] = x;
    place[4 * n + 1] = y;
    place[4 * n + 2] = z;
    place[4 * n + 3] = Math.atan2((b.x - a.x) * speed, (b.z - a.z) * speed);
    shape[4 * n] = 4.4 * fade;
    shape[4 * n + 1] = 1.8 * fade;
    shape[4 * n + 2] = 1.5 * fade;
    shape[4 * n + 3] = tone;
    glow[3 * n] = lights * fade;
    glow[3 * n + 1] = lights * fade * 0.45;
    glow[3 * n + 2] = 60;
    n++;
  }

  return n;
}

const RANGE = 2000;
const ROOT = (process.env.NEXT_PUBLIC_ROADS_URL ?? "/roads") + "/streets";

interface Tile {
  box: Box3;
  key: string;
  pending?: AbortController;
  retry?: number;
  mesh?: Mesh;
  drivers?: Driver[];
}

interface Manifest {
  size: number;
  tiles: [number, number, number, number][];
}

async function read<T>(key: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(ROOT + "/" + key + ".json", { signal });

  if (!response.ok)
    throw new Error("Street tile " + key + ": " + response.status);

  return response.json();
}

// Fetch one new tile per frame, nearest first. Keep a margin for camera
// movement. Terrain's kerb field remains visible while tiles arrive.
export class StreetTiles {
  readonly group = new Group();
  private tiles: Tile[] = [];
  private manifest?: AbortController;

  constructor(private material: Material) {}

  load() {
    const controller = new AbortController();
    this.manifest = controller;
    read<Manifest>("manifest", controller.signal)
      .then(({ tiles, size }) => {
        if (controller.signal.aborted) return;
        this.tiles = tiles.map(([x, z, min, max]) => ({
          key: x + "_" + z,
          // Include the last sample across a boundary plus the half-width.
          box: new Box3(
            new Vector3(x * size - 12, min * VERTICAL_SCALE - 1, z * size - 12),
            new Vector3(
              (x + 1) * size + 12,
              max * VERTICAL_SCALE + 1,
              (z + 1) * size + 12
            )
          ),
        }));
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      });
  }

  private async request(tile: Tile) {
    const controller = new AbortController();
    tile.pending = controller;

    try {
      const data = await read<Street[]>(tile.key, controller.signal);

      if (controller.signal.aborted) return;
      const { geometry, drivers } = buildStreets(data);
      tile.drivers = drivers;
      tile.mesh = new Mesh(geometry, this.material);
      tile.mesh.receiveShadow = true;
      tile.mesh.visible = false;
      this.group.add(tile.mesh);
    } catch (error) {
      if (!controller.signal.aborted) {
        tile.retry = performance.now() + 30000;
        console.error(error);
      }
    } finally {
      if (tile.pending === controller) tile.pending = undefined;
    }
  }

  private drop(tile: Tile) {
    tile.pending?.abort();

    if (tile.mesh) {
      this.group.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      tile.mesh = undefined;
      tile.drivers = undefined;
    }
  }

  update(eye: Vector3, view: Frustum, draw: (drivers: Driver[]) => void) {
    let next: Tile | undefined;

    let nearest = Infinity,
      pending = 0;

    for (const tile of this.tiles) {
      const distance = tile.box.distanceToPoint(eye);

      if (distance > RANGE + 950) {
        if (tile.mesh || tile.pending) this.drop(tile);
        continue;
      }

      const visible = distance < RANGE && view.intersectsBox(tile.box);

      if (tile.mesh) {
        tile.mesh.visible = visible;

        if (visible && tile.drivers) draw(tile.drivers);
      } else if (tile.pending) pending++;
      else if (
        distance < RANGE + 250 &&
        (!tile.retry || performance.now() > tile.retry)
      ) {
        const score = distance + (visible ? 0 : RANGE);

        if (score < nearest) {
          nearest = score;
          next = tile;
        }
      }
    }

    if (next && pending < 3) void this.request(next);
  }

  dispose() {
    this.manifest?.abort();

    for (const tile of this.tiles) this.drop(tile);
    this.tiles = [];
  }
}
