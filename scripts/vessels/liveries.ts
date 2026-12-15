// npm run build:assets -- ships
// The supplied Interislander SVG and Bluebridge's bb-logo-desktop.png
// (https://www.bluebridge.co.nz/media/1119/bb-logo-desktop.png) are stacked
// for print. Separate the marks to match the sides in plans/vehicles.
import { mkdirSync } from "node:fs";
import sharp, { type OverlayOptions, type Sharp } from "sharp";
import {
  FERRY_PAINT,
  panelWidth,
  panelHeight,
  panels,
  panelMetres,
  ferryNames,
  cellWidth,
} from "../../src/components/scene/vessels/ferryPaint";

const inter = sharp("scripts/vessels/interislander.svg", { density: 720 });
const blue = sharp("scripts/vessels/bluebridge.png");

async function artwork() {
  mkdirSync("public/ships", { recursive: true });
  const pieces: OverlayOptions[] = [];

  async function mark(
    source: Sharp,
    crop: [number, number, number, number],
    centre: number,
    bottom: number,
    span: number,
    metres: number,
    directional = false
  ) {
    const [left, top, width, height] = crop;
    const w = Math.round(span * panelWidth);
    const h = Math.round((metres / panelMetres) * panelHeight);

    const mask = source
      .clone()
      .extract({ left, top, width, height })
      .resize(w, h, { fit: "fill" })
      .extractChannel("alpha");

    for (const starboard of [false, true]) {
      const row = (source === blue ? 2 : 0) + Number(starboard);
      // The supplied dolphin faces right. Both rows start with the bow.
      const flip = directional || starboard;
      pieces.push({
        input: await mask.clone().flop(flip).png().toBuffer(),
        left: Math.round(centre * panelWidth - w / 2),
        top:
          (row + 1) * panelHeight -
          Math.round((bottom / panelMetres) * panelHeight) -
          h,
      });
    }
  }

  await mark(inter, [225, 478, 1921, 158], 0.299, 8.45, 0.18, 2.8);
  await mark(inter, [469, 716, 1404, 55], 0.299, 6.4, 0.137, 0.94);
  await mark(inter, [564, 57, 1074, 357], 0.477, 3, 0.154, 9.8, true);

  // The paired bars sit between the vents on either side of the title.
  await mark(blue, [547, 0, 1769, 198], 0.556, 10.55, 0.111, 2.85);
  await mark(blue, [731, 264, 1557, 102], 0.556, 5.65, 0.111, 1.65);

  for (const centre of [0.403, 0.699]) {
    await mark(blue, [0, 0, 418, 198], centre, 10.55, 0.045, 2.85);
  }

  const last = (panels - 1) * panelHeight;

  for (const [i, name] of ferryNames.entries()) {
    const label =
      Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="300">
      <text x="600" y="240" font-family="Arial,Helvetica,sans-serif" font-size="180" font-weight="bold" text-anchor="middle" fill="white">${name.toUpperCase()}</text>
    </svg>`);

    const input = await sharp(label)
      .trim()
      .resize(cellWidth - 32, 54, { fit: "fill" })
      .png()
      .toBuffer();

    pieces.push({ input, left: i * cellWidth + 16, top: last + 101 });
  }

  // The fern on the stacks climbs diagonally towards the stern.
  const leaves = await inter
    .clone()
    .extract({ left: 564, top: 110, width: 595, height: 304 })
    .flop()
    .extractChannel("alpha")
    .png()
    .toBuffer();

  const fern = await sharp(leaves)
    .rotate(-32, { background: "black" })
    .resize(304, 194, { fit: "fill" })
    .linear(0.55)
    .png()
    .toBuffer();

  pieces.push({ input: fern, left: 4 * cellWidth + 48, top: last + 31 });

  return sharp({
    create: {
      width: panelWidth,
      height: panelHeight * panels,
      channels: 3,
      background: "black",
    },
  })
    .composite(pieces)
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile("public" + FERRY_PAINT);
}

artwork().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
