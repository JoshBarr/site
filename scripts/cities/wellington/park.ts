import { createCanvas } from "@napi-rs/canvas";
import { BufferGeometry, Float32BufferAttribute } from "three/webgpu";
import { planting } from "./waitangi/gardens";
import { PARK, paint, parkSurface } from "./waitangi/surface";
import { parkedCars } from "./waitangi/parking";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import { groundUnder } from "./drape";
import { freybergCars } from "./waterfront/freybergCars";
import type { TileIndex } from "../../../src/components/scene/terrain/manifest";
import type { Point } from "../../../src/components/scene/assets/modelPack";
import { createRecreation } from "./waitangi/recreation";

// The skate park follows the two adjoining DEM tiles. Its fixtures and the
// relief in the concrete lie outside the street edits in the survey.
export async function recreation(index: TileIndex, origin: Point) {
  const [x, , z] = origin;
  const ground = await groundUnder(index, origin, PARK);
  const sites = planting();

  function draw(scale: number) {
    const canvas = createCanvas(316 * scale, 236 * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.translate(-260, -512);
    paint(ctx, sites);

    return canvas;
  }

  const mask = draw(0.5);

  const pixels = mask
    .getContext("2d")
    .getImageData(0, 0, mask.width, mask.height).data;

  const paving = parkSurface(ground, pixels);
  const beds = new BufferGeometry();
  beds.setAttribute(
    "position",
    new Float32BufferAttribute(
      sites.flatMap(([a, b]) => [a, ground(a, b) + 0.08, b]),
      3
    )
  );
  beds.setAttribute(
    "scale",
    new Float32BufferAttribute(
      sites.map((s) => s[2]),
      1
    )
  );

  // Same 128 m cell ordering and 13 byte records as build_parking.py.
  const cars = [
    ...parkedCars(ground),
    ...(await freybergCars(index, origin)),
  ].map((c) => ({
    ...c,
    x: c.x + x,
    z: c.z + z,
  }));

  const parkingCell = (v: number) => Math.floor(Math.round(v * 10) / 1280);
  cars.sort(
    (a, b) =>
      parkingCell(a.x) - parkingCell(b.x) || parkingCell(a.z) - parkingCell(b.z)
  );
  const parking = Buffer.alloc(cars.length * 13);
  cars.forEach((car, i) => {
    const at = i * 13;
    parking.writeInt32LE(Math.round(car.x * 10), at);
    parking.writeInt32LE(Math.round(car.z * 10), at + 4);
    parking.writeUInt16LE(
      Math.round(((car.y - 0.018) * 64) / VERTICAL_SCALE),
      at + 8
    );
    parking.writeUInt8(
      Math.round((car.heading * 128) / Math.PI) & 255,
      at + 10
    );
    parking.writeInt8(Math.round((car.grade * 512) / VERTICAL_SCALE), at + 11);
  });

  return {
    paving,
    beds,
    parking,
    image: await draw(5).encode("png"),
    full: createRecreation(ground),
    equipment: createRecreation(ground, true),
  };
}
