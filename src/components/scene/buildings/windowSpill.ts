import type { WindowPage } from "./windowDetail";
import type { BufferGeometry } from "three/webgpu";
import { wallIndex } from "../air/lightOcclusion";
import type { PoolRange } from "./pool";
import { WINDOW, type LightGrid } from "../air/localLights";
import { shaderHash as hash } from "../shaderHash";
import { ABOVE_GROUND, type BuildingData } from "./decode";
import {
  DARK_BUILDINGS,
  OCCUPANCY_OFFSET,
  SEED_RANDOM,
  STOREY,
  LATER_ROWS,
  TOWER_ROWS,
  CAP_ROWS,
  TRIM_ROWS,
  WINDOWLESS_SEED,
} from "./seed";
import { BAY, STREET_BUSIER } from "./wall";

// Invert the façade shader's interpolated bay/storey coordinates once on
// approaching a tile. Only the first two floors reach the footpath.
// Cache positions and switch thresholds, never the underlying pool buffers.
const cached = new WeakMap<object, Float32Array>();

const height = (word: number) =>
  (word * ABOVE_GROUND.range) / 65535 + ABOVE_GROUND.min;

const f = Math.fround;

interface WallBuffers {
  position: ArrayLike<number>;
  extra: ArrayLike<number>;
  index: ArrayLike<number>;
}

function emit(
  result: number[],
  x: number,
  y: number,
  z: number,
  nx: number,
  nz: number,
  bay: number,
  row: number,
  level: number,
  occupied: number
) {
  const id = hash(f(bay + 1e5 + row));
  const light = f(id * 1e6);
  const share = (0.2 + 1.6 * occupied) * (level ? 1 : STREET_BUSIER);
  result.push(
    x,
    y,
    z,
    nx,
    nz,
    id,
    share,
    (0.4 + 0.8 * hash(f(light + 7))) * (level ? 0.45 : 1)
  );
}

export function openings(
  { position: p, extra: e, index: original }: WallBuffers,
  page?: WindowPage
) {
  const result: number[] = [];

  const index =
    page?.lighting((x, y, z, nx, nz, bay, raw) => {
      const seed = raw % SEED_RANDOM;
      const occupied = hash(seed + OCCUPANCY_OFFSET);

      if (raw < WINDOWLESS_SEED && occupied >= DARK_BUILDINGS)
        emit(
          result,
          x,
          y,
          z,
          nx,
          nz,
          bay,
          f(hash(seed * 128) * 1e6),
          0,
          occupied
        );
    }) ?? original;

  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2];

    const raw = e[4 * a + 1],
      profile = e[4 * a + 3];

    const code = profile & 255;

    if (
      !code ||
      raw >= WINDOWLESS_SEED ||
      code === 255 ||
      code === LATER_ROWS ||
      code === TRIM_ROWS ||
      code === CAP_ROWS
    )
      continue;
    const seed = raw % SEED_RANDOM;
    const occupied = hash(seed + OCCUPANCY_OFFSET);

    if (occupied < DARK_BUILDINGS) continue;

    const ax = p[3 * a],
      ay = p[3 * a + 1],
      az = p[3 * a + 2];

    const ux = p[3 * b] - ax,
      uy = p[3 * b + 1] - ay,
      uz = p[3 * b + 2] - az;

    const vx = p[3 * c] - ax,
      vy = p[3 * c + 1] - ay,
      vz = p[3 * c + 2] - az;

    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;

    const len = Math.hypot(nx, nz);

    if (!len || Math.abs(ny) > 0.25 * len) continue;
    const mapped = code === 254;
    const tower = code >= TOWER_ROWS && code < TOWER_ROWS + 4;
    const later = code >= LATER_ROWS && code < LATER_ROWS + 16;
    const style = (profile >> 11) & 3;
    const spacing = later ? [3.35, 4.1, 3.1, 2.55][style] : BAY;
    const phase = hash(seed + 1237);

    const diagonal =
      Math.min(Math.abs(nx), Math.abs(nz)) >=
      (Math.SQRT2 - 1) * Math.max(Math.abs(nx), Math.abs(nz));

    const xAxis = Math.abs(nz) > Math.abs(nx);

    const along = (v: number) => {
      if (mapped) return e[v * 4 + 2] & 1;

      if (tower) return e[v * 4] / 32;

      const x = p[v * 3],
        z = p[v * 3 + 2];

      const d = diagonal
        ? f(f(x + (nx * nz < 0 ? z : -z)) * Math.SQRT1_2)
        : xAxis
          ? x
          : z;

      return (
        Math.floor(f(f(d / spacing) + phase)) *
        Math.sign(diagonal || xAxis ? -nz : nx)
      );
    };

    const up = (v: number) => {
      const word = e[4 * v + 2];

      if (mapped) return (word >> 1) & 1;

      if (tower) return word / 32;

      return (
        (height(word) - (style || later ? (profile >> 13) * 0.25 : 0)) /
        (later ? 2.85 : STOREY)
      );
    };

    const u = along(a),
      v = up(a);

    const du = along(b) - u,
      dv = up(b) - v;

    const eu = along(c) - u,
      ev = up(c) - v;

    const det = du * ev - eu * dv;

    if (Math.abs(det) < 1e-5) continue;
    const rows = mapped ? 1 : Math.min(2, later ? code - LATER_ROWS : code);
    const end = Math.max(u, u + du, u + eu);

    for (let level = 0; level < rows; level++) {
      const row = f(hash(seed * 128 + level) * 1e6);

      for (let col = Math.min(u, u + du, u + eu); col < end; col++) {
        // A slight offset gives a shared diagonal to just one triangle.
        const s = col + 0.501 - u,
          t = level + (mapped ? 0.5 : 0.55) - v;

        const m = (s * ev - eu * t) / det,
          n = (du * t - s * dv) / det;

        if (m < 0 || n < 0 || m + n > 1) continue;
        const bay = mapped ? e[4 * a + 2] >> 3 : col;

        if (!mapped && !tower) {
          if (!level && (later || style) && hash(bay + seed * 123) > 0.87)
            continue;

          const above =
            (1 - m - n) * height(e[4 * a]) +
            m * height(e[4 * b]) +
            n * height(e[4 * c]);

          if (above < 0.75) continue;
        }

        emit(
          result,
          ax + m * ux + n * vx,
          ay + m * uy + n * vy,
          az + m * uz + n * vz,
          nx / len,
          nz / len,
          bay,
          row,
          level,
          occupied
        );
      }
    }
  }

  return new Float32Array(result);
}

export function windowSpill(
  grid: LightGrid,
  key: PoolRange | BufferGeometry | BuildingData,
  read: () => WallBuffers,
  night: number,
  occupancy: number,
  page?: WindowPage
) {
  let buffers: WallBuffers | undefined;

  if (grid.occlusion) {
    grid.walls.push(
      wallIndex(key, () => {
        buffers = read();

        return page ? { ...buffers, index: page.saved } : buffers;
      })
    );
  }

  if (!night) return;
  let data = cached.get(page ?? key);

  if (!data) {
    data = openings(buffers ?? read(), page);
    cached.set(page ?? key, data);
  }

  for (let i = 0; i < data.length; i += 8) {
    if (data[i + 5] > Math.min(1, data[i + 6] * occupancy) * night) continue;
    grid.add(
      WINDOW,
      data[i],
      data[i + 1],
      data[i + 2],
      data[i + 3],
      data[i + 4],
      0,
      data[i + 7]
    );
  }
}
