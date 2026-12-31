// Apply council corrections after the regional roadbeds, before encoding.
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const root = "public/roads/wellington/";
const cuts = new Set(JSON.parse(await readFile(root + "cuts.json", "utf8")));
const eased = JSON.parse(await readFile(root + "landings.json", "utf8"));

/** The regional streets that landings.py moved, for the ground to clear too. */
export const landings = () =>
  eased.map((road) => {
    const xs = road.rows.filter((_, i) => i % 9 === 0).map((x) => x / 10);
    const zs = road.rows.filter((_, i) => i % 9 === 1).map((z) => z / 10);

    return {
      roads: [road],
      box: {
        min: { x: Math.min(...xs) - 16, z: Math.min(...zs) - 16 },
        max: { x: Math.max(...xs) + 16, z: Math.max(...zs) + 16 },
      },
    };
  });

export function hasCut(level, x, y) {
  return cuts.has([level, x, y].join("_"));
}

export async function applyCut(level, x, y, data, info) {
  const base = [level, x, y].join("_");
  const patch = root + "cuts/" + base + ".bin";
  const records = gunzipSync(await readFile(patch));

  if (
    info.width !== 259 ||
    info.height < 518 ||
    info.channels !== 3 ||
    records.length % 8
  )
    throw Error("Terrain encoding changed " + base);

  lay(records, data, base);
}

/** One tile's records, from grade.py, over its pixels. */
export function lay(records, data, base) {
  for (let i = 0; i < records.length; i += 8) {
    const packed = records.readUInt32LE(i);
    const k = (packed & 131071) * 3;
    const h = records.readUInt16LE(i + 4);
    const relief = records.readUInt16LE(i + 6);

    if (k >= 259 * 259 * 3 || relief > 127)
      throw Error("Invalid roadbed patch " + base);

    const value = Math.min(h, data.readUInt16BE(k));
    data.writeUInt16BE(value, k);
    // The third byte is the relief, and whether a building's on it.
    data[k + 2] = Math.max(data[k + 2], (relief << 1) | (data[k + 2] & 1));

    if (packed & 131072) {
      const paint = k + 259 * 259 * 3;
      data.fill(255, paint, paint + 3);
    }
  }
}
