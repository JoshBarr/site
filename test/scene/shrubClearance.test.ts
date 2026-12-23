import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import sharp from "sharp";
import { expect, it } from "vitest";
import type { StreetFile } from "../../src/components/scene/traffic/streets";
import { decodeStreet } from "../../src/components/scene/traffic/wellington";
import {
  clearPage,
  decodeCleared,
} from "../../src/components/scene/trees/Shrubs";

const PAGE = 1024;
const HALF = 32768;
const root = "public/roads/wellington";

const unpack = (path: string) =>
  new Uint8Array(gunzipSync(readFileSync(path))).buffer;

const cleared = decodeCleared(unpack(root + "/shrubs.bin"));

async function readPage(folder: string, key: string) {
  const { data, info } = await sharp(`public/trees/${folder}/${key}.png`)
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true });

  expect([info.width, info.height, info.channels]).toEqual([PAGE, PAGE, 1]);

  return new Uint8Array(data);
}

/** The pages of a folder, by x * 16 + z. */
async function readPages(folder: string) {
  const keys: string[] = JSON.parse(
    readFileSync(`public/trees/${folder}/index.json`, "utf8")
  );

  const pages = await Promise.all(
    keys.map(async (key) => {
      const [x, z] = key.split("_").map(Number);

      return [x * 16 + z, await readPage(folder, key)] as const;
    })
  );

  return new Map(pages);
}

it("empties only the listed cells of a page", () => {
  const page = new Uint8Array(16).fill(9);
  const first = (2 * 16 + 3) * page.length;
  const list = Uint32Array.of(first - 1, first, first + 5, first + 16);
  clearPage(page, list, 2, 3);
  expect([...page.keys()].filter((i) => !page[i])).toEqual([0, 5]);
});

type Point = readonly [x: number, z: number];

/** Every page of shrubs, less the cleared, and what stands in a triangle:
 * shrubs in it, and clumps of the bush floor near enough to lie across it. */
async function plantedPages() {
  const [pages, bush] = await Promise.all([
    readPages("shrubs"),
    readPages("understorey"),
  ]);

  // A stale list, from before the shrubs were last surveyed, points at empty
  // cells.
  for (const cell of cleared)
    if (!pages.get(cell >>> 20)?.[cell & (PAGE * PAGE - 1)])
      throw Error("Rebuild shrubs.bin: no shrub at " + cell);

  for (const [key, page] of pages) clearPage(page, cleared, key >> 4, key & 15);

  const at = (from: Map<number, Uint8Array>, gx: number, gz: number) =>
    from.get(((gx >> 10) << 4) | (gz >> 10))?.[
      (gz & (PAGE - 1)) * PAGE + (gx & (PAGE - 1))
    ];

  // Shrubs stand on a 2 m lattice, one to each 4 m cell. Try the lattice
  // points inside the triangle.
  return ([ax, az]: Point, [bx, bz]: Point, [cx, cz]: Point) => {
    const x1 = Math.max(ax, bx, cx);
    const z1 = Math.max(az, bz, cz);
    let shrubs = 0;
    let clumps = 0;

    for (let x = Math.ceil(Math.min(ax, bx, cx) / 2) * 2; x <= x1; x += 2)
      for (let z = Math.ceil(Math.min(az, bz, cz) / 2) * 2; z <= z1; z += 2) {
        const u = (bx - ax) * (z - az) - (bz - az) * (x - ax);
        const v = (cx - bx) * (z - bz) - (cz - bz) * (x - bx);
        const w = (ax - cx) * (z - cz) - (az - cz) * (x - cx);

        if (Math.min(u, v, w) < 0 && Math.max(u, v, w) > 0) continue;

        const gx = Math.floor((x + HALF) / 4);
        const gz = Math.floor((z + HALF) / 4);
        const sample = at(pages, gx, gz);

        if (
          sample &&
          ((sample >> 6) & 1) === ((x >> 1) & 1) &&
          sample >> 7 === ((z >> 1) & 1)
        )
          shrubs++;

        for (let i = 0; i < 9; i++)
          if (at(bush, gx - 1 + (i % 3), gz - 1 + Math.floor(i / 3))) clumps++;
      }

    return { shrubs, clumps };
  };
}

it("leaves no surveyed shrub or clump of bush on any drawn street", async () => {
  const standing = await plantedPages();
  const surveyed = new Set<string>();
  const city = { shrubs: 0, clumps: 0 };
  const regional = { shrubs: 0, clumps: 0 };

  function check(total: typeof city, a: Point, b: Point, c: Point) {
    const found = standing(a, b, c);
    total.shrubs += found.shrubs;
    total.clumps += found.clumps;
  }

  function ribbons({ roads }: Pick<StreetFile, "roads">) {
    for (const road of roads) {
      if (road.deck || "bridge" in road) continue;
      const { rows } = road;

      const kerb = (i: number, side: number): Point => [
        (rows[i] + side * rows[i + 2]) / 10,
        (rows[i + 1] + side * rows[i + 3]) / 10,
      ];

      for (let i = 9; i < rows.length; i += 9) {
        const [a, b] = [kerb(i - 9, -1), kerb(i - 9, 1)];
        const [c, d] = [kerb(i, 1), kerb(i, -1)];
        check(regional, a, b, c);
        check(regional, a, c, d);
      }
    }
  }

  for (const file of readdirSync(root + "/streets")) {
    const key = file.slice(0, -4);
    surveyed.add(key);
    const { data, geo } = decodeStreet(unpack(root + "/streets/" + file), key);
    const p = geo.getAttribute("position").array;
    const index = geo.index!.array;
    const at = (i: number): Point => [p[index[i] * 3], p[index[i] * 3 + 2]];

    for (let i = 0; i < index.length; i += 3)
      check(city, at(i), at(i + 1), at(i + 2));

    ribbons(data);
    geo.dispose();
  }

  for (const file of readdirSync("public/roads/streets")) {
    if (!/^-?\d+_-?\d+\.json$/.test(file) || surveyed.has(file.slice(0, -5)))
      continue;
    ribbons(JSON.parse(readFileSync("public/roads/streets/" + file, "utf8")));
  }

  const none = { shrubs: 0, clumps: 0 };
  expect({ city, regional }).toEqual({ city: none, regional: none });
}, 20_000);
