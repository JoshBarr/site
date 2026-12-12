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

interface Track {
  count: number;
  phase: number;
  period: number;
  // Decimetres east and south, centimetres high, milliseconds, braking.
  points: number[];
}

interface StreetFile {
  roads: { paint: boolean; rows: number[] }[];
  corners: number[][];
  tracks: Track[];
}

const height = (v: number) => v * 0.01 * VERTICAL_SCALE + 0.19;

export function buildStreets({ roads, corners, tracks }: StreetFile) {
  const positions: number[] = [],
    marks: number[] = [],
    indices: number[] = [];

  for (const { paint, rows } of roads) {
    // Two kerbs, a centreline, distance along the way and line coverage.
    for (let i = 0; i < rows.length; i += 9) {
      const x = rows[i] / 10,
        z = rows[i + 1] / 10,
        dx = rows[i + 2] / 10,
        dz = rows[i + 3] / 10;

      const n = positions.length / 3;
      positions.push(
        x - dx,
        height(rows[i + 4]),
        z - dz,
        x,
        height(rows[i + 5]),
        z,
        x + dx,
        height(rows[i + 6]),
        z + dz
      );

      for (let k = 0; k < 3; k++)
        marks.push(paint ? k : 0.5, rows[i + 7] / 10, 2, rows[i + 8] - 1);

      if (i)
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
  }

  for (const fan of corners) {
    const base = positions.length / 3;

    for (let i = 0; i < fan.length; i += 3) {
      positions.push(fan[i] / 10, height(fan[i + 2]), fan[i + 1] / 10);
      marks.push(0.5, 0, 2, -1);
      const n = base + i / 3;

      if (i >= 6) indices.push(base, n, n - 1);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("mark", new Float32BufferAttribute(marks, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  return { geometry, drivers: tracks };
}

const bounds = new Sphere(new Vector3(), 6);

interface BufferValues {
  length: number;
  [index: number]: number;
}

export function placeCars(
  tracks: Track[],
  seconds: number,
  eye: Vector3,
  view: Frustum,
  place: BufferValues,
  shape: BufferValues,
  glow: BufferValues,
  grade: BufferValues,
  lights: number,
  offset = 0
) {
  let n = offset;

  for (const { points: p, count, phase, period } of tracks) {
    const last = p.length - 5;
    // Pick just the evenly spaced departures currently on this section.
    // Half-open intervals give each shared endpoint to one tile.
    const step = period / count;
    const now = seconds * 1000 + phase * period;
    const first = Math.ceil((p[3] - now) / step);

    for (let k = first; k * step + now < p[last + 3]; k++) {
      if (n >= place.length / 4) return n;
      const ms = k * step + now;

      let lo = 0,
        hi = last / 5;

      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;

        if (p[mid * 5 + 3] < ms) lo = mid;
        else hi = mid;
      }

      const a = lo * 5,
        b = hi * 5;

      const t = (ms - p[a + 3]) / (p[b + 3] - p[a + 3]);

      const dx = p[b] - p[a],
        dz = p[b + 1] - p[a + 1];

      const x = (p[a] + dx * t) / 10,
        z = (p[a + 1] + dz * t) / 10;

      const y = height(p[a + 2] + (p[b + 2] - p[a + 2]) * t);
      bounds.center.set(x, y, z);

      if (
        eye.distanceToSquared(bounds.center) > RANGE ** 2 ||
        !view.intersectsSphere(bounds)
      )
        continue;

      const fade = Math.max(
        0,
        Math.min(
          1,
          ms / 1200,
          (period - ms) / 1200,
          (RANGE - eye.distanceTo(bounds.center)) / 200
        )
      );

      place[4 * n] = x;
      place[4 * n + 1] = y;
      place[4 * n + 2] = z;
      place[4 * n + 3] = Math.atan2(dx, dz);

      const slope =
        (height(p[b + 2]) - height(p[a + 2])) /
        Math.max(0.5, Math.hypot(dx, dz) / 10);

      grade[n] = Math.max(-0.32, Math.min(0.32, slope));
      shape[4 * n] = 4.4 * fade;
      shape[4 * n + 1] = 1.8 * fade;
      shape[4 * n + 2] = 1.5 * fade;
      shape[4 * n + 3] =
        0.18 + ((phase + (((k % count) + count) % count) * 0.618) % 1) * 0.76;
      glow[3 * n] = lights * fade;
      glow[3 * n + 1] = (lights * 0.45 + p[b + 4] * 0.75) * fade;
      glow[3 * n + 2] = 60;
      n++;
    }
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
  drivers?: Track[];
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
            new Vector3(x * size - 16, min * VERTICAL_SCALE - 1, z * size - 16),
            new Vector3(
              (x + 1) * size + 16,
              max * VERTICAL_SCALE + 1,
              (z + 1) * size + 16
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
      const data = await read<StreetFile>(tile.key, controller.signal);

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

  update(eye: Vector3, view: Frustum, draw: (drivers: Track[]) => void) {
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
