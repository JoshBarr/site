import { createCanvas } from "@napi-rs/canvas";
import { BufferGeometry, Float32BufferAttribute } from "three/webgpu";
import { planting } from "./waitangi/gardens";
import { paint, parkSurface } from "./waitangi/surface";
import { parkedCars } from "./waitangi/parking";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import sharp from "sharp";
import type { TileIndex } from "../../../src/components/scene/terrain/manifest";
import type { Point } from "../../../src/components/scene/assets/modelPack";
import { parkGround } from "./waitangi/prepare";
import { createRecreation } from "./waitangi/recreation";

// The skate park follows the two adjoining DEM tiles. Its fixtures and the
// relief in the concrete lie outside the street edits in the survey.
export async function recreation(index: TileIndex, [x, , z]: Point) {
  const { tileCells: cells, apron, encoding, rootSize } = index.manifest;
  const level = index.maxLevel;
  const size = index.tileSize(level);
  const cell = (v: number) => Math.floor((v + rootSize / 2) / size);

  const tiles = await Promise.all(
    [440, 554].map(async (e) => {
      const i = cell(x + e);
      const j = cell(z + 640);
      const [tx, tz] = index.tileOrigin(level, i, j);

      const { data, info } = await sharp(
        ".cache/terrain/surface/terrain-baked" +
          "/" +
          level +
          "/" +
          i +
          "/" +
          j +
          ".webp"
      )
        .raw()
        .toBuffer({ resolveWithObject: true });

      const heights = Uint8Array.from(
        { length: index.samples ** 2 * 2 },
        (_, k) => data[Math.floor(k / 2) * info.channels + (k % 2)]
      );

      return { heights, x: tx - x, z: tz - z };
    })
  );

  const ground = parkGround({
    tiles,
    size,
    cells,
    apron,
    encoding,
  });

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
  const cars = parkedCars(ground).map((c) => ({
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
