// npm run build:assets -- ships
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { createShipModel } from "../../src/components/scene/vessels/models";
import { designs } from "../../src/components/scene/vessels/shipDesigns";
import {
  HEADER_BYTES,
  views,
  type ShipFrame,
} from "../../src/components/scene/vessels/shipBake";
import { bakeView } from "./raster";

mkdirSync("public/ships", { recursive: true });

for (const spec of designs) {
  const { geometry, lights } = createShipModel(spec);
  const { position, color, glow } = geometry.attributes;

  const source = createHash("sha256")
    .update(position.array)
    .update(color.array)
    .update(glow.array)
    .digest("hex");

  for (const size of [64, 128, 256] as const) {
    const { directions } = views[size];
    const blocks: Buffer[] = [];

    for (const direction of directions) {
      const { span, centre, pixels } = bakeView(geometry, direction, size);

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
