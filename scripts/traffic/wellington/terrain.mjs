// Apply sparse Wellington roadbed and shading changes to the finished
// terrain, leaving the original available for comparisons and fallbacks.
import { mkdir, readFile, stat, writeFile, readdir } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import sharp from "sharp";

const root = "public/terrain-baked";
const cuts = "public/roads/wellington/cuts";
const files = (await readdir(cuts)).filter((file) => file.endsWith(".bin"));

const changed = (path) =>
  stat(path).then(
    (s) => s.mtimeMs,
    () => 0
  );

const script = await changed(import.meta.filename);

async function apply(file) {
  const [level, x, y] = file.slice(0, -4).split("_");
  const base = level + "/" + x + "/" + y + ".webp";
  const input = root + "/" + base;
  const output = root + "/wellington/" + base;
  const patch = cuts + "/" + file;

  if (
    (await changed(output)) >
    Math.max(script, await changed(input), await changed(patch))
  )
    return;

  const { data, info } = await sharp(input)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const records = gunzipSync(await readFile(patch));

  if (
    info.width !== 259 ||
    info.height < 518 ||
    info.channels !== 3 ||
    records.length % 8
  )
    throw Error("Terrain encoding changed " + base);

  for (let i = 0; i < records.length; i += 8) {
    const packed = records.readUInt32LE(i);
    const k = (packed & 131071) * 3;
    const h = records.readUInt32LE(i + 4);

    if (k >= 259 * 259 * 3 || h > 65535)
      throw Error("Invalid roadbed patch " + base);

    const value = Math.min(h, data.readUInt16BE(k));
    data.writeUInt16BE(value, k);

    if (packed & 131072) {
      const paint = k + 259 * 259 * 3;
      data.fill(255, paint, paint + 3);
    }
  }

  await mkdir(root + "/wellington/" + level + "/" + x, { recursive: true });
  await writeFile(
    output,
    await sharp(data, { raw: info })
      .webp({ lossless: true, effort: 1 })
      .toBuffer()
  );
}

let next = 0;

await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (next < files.length) await apply(files[next++]);
  })
);

console.log(files.length, "Wellington terrain tiles ready");
