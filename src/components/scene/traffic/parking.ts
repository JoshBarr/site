import { city } from "../../../city";
import { SURVEY } from "../../../city/streets";
import { type Frustum, Sphere, type Vector3 } from "three/webgpu";
import { featureLOD } from "../assets/featureLOD";
import { random } from "../random";
import { VERTICAL_SCALE } from "../terrain/scale";
import { passengerModel } from "./vehicles";

export interface ParkedCar {
  x: number;
  y: number;
  z: number;
  heading: number;
  grade: number;
  bank?: number;
  model: number;
  tone: number;
  opacity?: number;
}

// build_parking.py orders the records by 128 m cell. Keep the file packed
// and visit only the cells near the eye, including across cell boundaries.
const CELL = 128;
const STRIDE = 13;

// Use a typical body width for a shared cutoff across all passenger models.
const visibility = featureLOD({ minDevicePixels: 2.5, maxDistance: 550 });
const key = (x: number, z: number) => x * 65536 + z;

export function parkingIndex(buffer: ArrayBuffer) {
  if (buffer.byteLength % STRIDE) throw new Error("Invalid parking data");
  const data = new DataView(buffer);
  const cells = new Map<number, { start: number; end: number }>();

  for (let i = 0; i < buffer.byteLength; i += STRIDE) {
    const x = Math.floor(data.getInt32(i, true) / (10 * CELL));
    const z = Math.floor(data.getInt32(i + 4, true) / (10 * CELL));
    const k = key(x, z);
    const cell = cells.get(k);

    if (cell) cell.end = i + STRIDE;
    else cells.set(k, { start: i, end: i + STRIDE });
  }

  const bounds = new Sphere();
  bounds.radius = 3;

  const car: ParkedCar = {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    grade: 0,
    model: 0,
    tone: 0,
  };

  // The visitor copies the current pose straight into traffic's instance
  // buffers. As with moving cars, no per-frame allocation per vehicle.
  return (
    eye: Vector3,
    view: Frustum,
    devicePixelAngle: number,
    visit: (car: ParkedCar) => void
  ) => {
    const range = visibility.reach(1.8, 1 / devicePixelAngle);
    const east = Math.floor((eye.x + range) / CELL);
    const south = Math.floor((eye.z + range) / CELL);

    for (let x = Math.floor((eye.x - range) / CELL); x <= east; x++) {
      for (let z = Math.floor((eye.z - range) / CELL); z <= south; z++) {
        const cell = cells.get(key(x, z));

        if (!cell) continue;

        for (let i = cell.start; i < cell.end; i += STRIDE) {
          const u = data.getInt32(i, true);
          const v = data.getInt32(i + 4, true);
          const y = (data.getUint16(i + 8, true) / 64) * VERTICAL_SCALE + 0.018;
          bounds.center.set(u / 10, y, v / 10);
          const distance = bounds.center.distanceToSquared(eye);

          if (distance >= range * range || !view.intersectsSphere(bounds))
            continue;

          const seed = Math.imul(u, 73856093) ^ Math.imul(v, 19349663);
          car.x = bounds.center.x;
          car.y = y;
          car.z = bounds.center.z;
          car.heading = data.getUint8(i + 10) * (Math.PI / 128);
          car.grade = data.getInt8(i + 11) * (VERTICAL_SCALE / 512);
          car.bank = data.getInt8(i + 12) * (VERTICAL_SCALE / 512);
          car.model = passengerModel(random(seed));
          car.tone = 0.19 + random(seed + 1) * 0.75;
          const t = Math.min(1, 4 * (1 - Math.sqrt(distance) / range));
          car.opacity = t * t * (3 - 2 * t);
          visit(car);
        }
      }
    }
  };
}

export async function loadParking(signal: AbortSignal) {
  const urls = [SURVEY + "/parking.bin", ...(city.parking ?? [])];

  const pages = await Promise.all(
    urls.map(async (url) => {
      const response = await fetch(url, { signal });

      if (!response.ok) throw new Error("Parking data: " + response.status);

      return parkingIndex(await response.arrayBuffer());
    })
  );

  return (...args: Parameters<(typeof pages)[number]>) => {
    for (const page of pages) page(...args);
  };
}
