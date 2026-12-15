// npm run build:assets -- ships
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createShipModel } from "../../src/components/scene/vessels/models";
import { designs } from "../../src/components/scene/vessels/shipDesigns";
import {
  HEADER_BYTES,
  views,
  type ShipFrame,
} from "../../src/components/scene/vessels/shipBake";
import { bakeView, loadPaint, shipSource } from "./raster";

mkdirSync("public/ships", { recursive: true });

async function bake() {
  const paint = await loadPaint();

  for (const spec of designs) {
    const { geometry, lights } = createShipModel(spec);
    const source = shipSource(geometry, paint);

    for (const size of [64, 128, 256] as const) {
      const { directions } = views[size];
      const blocks: Buffer[] = [];

      for (const direction of directions) {
        const { span, centre, pixels } = bakeView(
          geometry,
          direction,
          size,
          paint
        );

        if (!blocks.length) {
          const frame: ShipFrame = { span, centre, lights, source };
          blocks.push(Buffer.from(JSON.stringify(frame)));
        }

        blocks.push(gzipSync(pixels));
      }

      const ends = new Uint32Array(blocks.length);
      let offset = ends.byteLength;
      blocks.forEach((block, i) => {
        offset += block.length;
        ends[i] = offset;
      });

      if (ends[0] > HEADER_BYTES)
        throw new Error("Ship metadata exceeds the range read by the browser");
      const file = Buffer.concat([Buffer.from(ends.buffer), ...blocks]);
      writeFileSync(`public/ships/${spec.id}-${size}.bin`, file);
      console.log(
        spec.id,
        size,
        directions.length,
        Math.round(file.length / 1024) + " KiB"
      );
    }

    geometry.dispose();
  }
}

void bake();
