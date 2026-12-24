import { perRenderer } from "../rendererResources";
import { CubeTexture, DataTexture, RedFormat, Vector3 } from "three/webgpu";
import { overcastFor } from "../environment";
import { BEARINGS, ELEVATIONS, radianceAt } from "../sky/atmosphere";
import { COLUMNS, Skyline } from "./skyline";
import type { TileCache } from "../terrain/TileCache";
import type { Sky } from "../sky/skyModel";
import type { SunPosition } from "../sun";

// One linear luminance channel, 24 KiB before mipmaps. The scene's sky
// changes on clock ticks, seeks and weather updates, never on camera turns.
const SIZE = 64;
export const SKY_RANGE = 2;

/** Time given to working out the skyline in any one frame, ms. */
const SLICE = 0.4;

// Inverse cube lookup, including Three's X flip for uploaded cubemaps.
function direction(face: number, u: number, v: number, d: Vector3) {
  switch (face) {
    case 0:
      return d.set(-1, -v, -u);
    case 1:
      return d.set(1, -v, u);
    case 2:
      return d.set(-u, 1, v);
    case 3:
      return d.set(-u, -1, -v);
    case 4:
      return d.set(-u, -v, 1);
    default:
      return d.set(u, -v, -1);
  }
}

// Cache the upper hemisphere once. The ground stays dark, and only
// the angular distance from the sun changes as the sky turns.
const span = BEARINGS - 1;

function skyCoordinates() {
  const rays = new Float32Array(3 * SIZE * SIZE * 6);
  const d = new Vector3();
  let i = 0;

  for (let face = 0; face < 6; face++) {
    for (let k = 0; k < SIZE * SIZE; k++) {
      const u = (((k % SIZE) + 0.5) * 2) / SIZE - 1;
      const v = ((Math.floor(k / SIZE) + 0.5) * 2) / SIZE - 1;
      direction(face, u, v, d).normalize();

      if (d.y <= 0) continue;

      rays[i++] = face * SIZE * SIZE + k;
      rays[i++] = (Math.atan2(d.x, -d.z) * span) / Math.PI;
      rays[i++] = Math.sqrt((Math.asin(d.y) * 2) / Math.PI) * (ELEVATIONS - 1);
      rays[i++] = (1 - d.y) ** 8;
      rays[i++] =
        (Math.round((Math.atan2(d.x, -d.z) * COLUMNS) / (2 * Math.PI)) +
          COLUMNS) %
        COLUMNS;
      rays[i++] = d.y / Math.hypot(d.x, d.z);
    }
  }

  return rays;
}

const rays = skyCoordinates();

export function createVehicleSky() {
  const faces = Array.from({ length: 6 }, () => new Uint8Array(SIZE * SIZE));

  const texture = new CubeTexture(
    faces.map((data) => new DataTexture(data, SIZE, SIZE, RedFormat))
  );

  texture.format = RedFormat;
  texture.name = "Vehicle sky";
  /** What's reflected, and the one being worked out to take its place. */
  let skyline = new Skyline();
  let coming = new Skyline();
  let work: Generator<void> | null = null;
  const light = new Uint8Array(6 * SIZE * SIZE);
  const dome = new Float32Array(BEARINGS * ELEVATIONS);

  for (const face of faces) face.fill(Math.round((0.018 * 255) / SKY_RANGE));

  // Same bearing and elevation coordinates as skyModel.towards. Interpolate
  // the already integrated sky instead of rendering the world six times.
  function sample(x: number, y: number) {
    const i = Math.min(Math.floor(x), BEARINGS - 2);
    const j = Math.min(Math.floor(y), ELEVATIONS - 2);
    const k = j * BEARINGS + i;
    const lo = dome[k] + (x - i) * (dome[k + 1] - dome[k]);

    const hi =
      dome[k + BEARINGS] +
      (x - i) * (dome[k + BEARINGS + 1] - dome[k + BEARINGS]);

    return lo + (y - j) * (hi - lo);
  }

  function update(sky: Sky, sun: SunPosition, night: number, cover: number) {
    const bearing = ((((sun.azimuth + 540) % 360) - 180) * span) / 180;
    const clear = sky.beam * (1 - overcastFor(cover));
    // Work relative to the dome mean, with a separate night exposure.
    const scale = (0.28 * Math.PI) / Math.max(sky.light.sky, 1e-8);

    for (let j = 0; j < ELEVATIONS; j++)
      for (let i = 0; i < BEARINGS; i++) {
        const light = radianceAt(sky.light, sun.altitude, j, i) * scale;
        dome[j * BEARINGS + i] = Math.min(SKY_RANGE, light);
      }

    for (let i = 0; i < rays.length; i += 6) {
      const pixel = rays[i];
      const angle = Math.abs(rays[i + 1] - bearing);
      const x = Math.min(angle, 2 * span - angle);
      const y = rays[i + 2];
      const horizon = rays[i + 3];
      const cloud = 0.32 + 0.1 * horizon;
      const daylight = cloud + (sample(x, y) - cloud) * clear;
      const grey = daylight * (1 - night) + (0.024 + 0.07 * horizon) * night;
      light[pixel] = Math.round((grey * 255) / SKY_RANGE);
    }

    compose();
  }

  function compose() {
    for (let i = 0; i < rays.length; i += 6) {
      const pixel = rays[i],
        k = rays[i + 4];

      const face = faces[Math.floor(pixel / (SIZE * SIZE))];

      // Block direct sky (including the solar highlight) behind scenery.
      const reflected =
        rays[i + 5] <= skyline.top[k]
          ? Math.min(light[pixel], 64) * skyline.shade[k]
          : light[pixel];

      face[pixel % (SIZE * SIZE)] = Math.round(reflected);
    }

    texture.needsUpdate = true;
  }

  let last = -Infinity;

  /** Gets on with a skyline that's been started, for `budget` ms. */
  function advance(budget = SLICE) {
    if (!work) return;
    const start = performance.now();

    while (!work.next().done) {
      if (performance.now() - start >= budget) return;
    }

    work = null;
    [skyline, coming] = [coming, skyline];
    compose();
  }

  /**
   * Call once a frame with where the reflections are seen from, or
   * advance() with nowhere to see them from. A new skyline's worked out over
   * a few frames, and shown once it's whole.
   */
  function capture(
    x: number,
    y: number,
    z: number,
    seconds: number,
    terrain: Pick<TileCache, "heightAt">
  ) {
    // The first comes whole, so nothing's seen reflecting an empty city.
    const budget = last === -Infinity ? Infinity : SLICE;

    if (!work) {
      const age = seconds - last;

      // Revisit a stationary probe for streaming tiles, cap a moving one at 4 Hz.
      if (
        age >= 0 &&
        (age < 0.25 ||
          (age < 1.5 &&
            (x - skyline.x) ** 2 + (z - skyline.z) ** 2 + (y - skyline.y) ** 2 <
              36))
      )
        return;
      last = seconds;
      work = coming.sample(x, y, z, terrain);
    }

    advance(budget);
  }

  return { texture, update, capture, advance };
}

export const vehicleSkyFor = perRenderer(createVehicleSky, (sky) =>
  sky.texture.dispose()
);
