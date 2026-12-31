import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { createGroundSampler } from "../../scripts/lib/geo.mjs";
import { belowBridges } from "../../scripts/traffic/street_decks.mjs";
import { decodeStreet } from "../../scripts/traffic/surveyGeometry";
import { lay } from "../../scripts/traffic/wellington/terrain.mjs";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { Roads } from "../../src/components/scene/traffic/roads";

// The ground round the streets: where grade.py lowers a tile's, and which
// streets can't believe the bare earth, for the bridge over them.

const SIDE = 259;

/** A tile's pixels on level ground, `height` as it's stored. */
function tile(height: number, relief: number, built: number) {
  const data = Buffer.alloc(SIDE * SIDE * 2 * 3);

  for (let k = 0; k < SIDE * SIDE * 3; k += 3) {
    data.writeUInt16BE(height, k);
    data[k + 2] = (relief << 1) | built;
  }

  return data;
}

/** One of grade.py's records: a pixel, its height, relief and road paint. */
function record(at: number, height: number, relief = 0, road = 0) {
  const bytes = Buffer.alloc(8);

  bytes.writeUInt32LE(at | (road * 131072));
  bytes.writeUInt32LE(height | (relief << 16), 4);

  return bytes;
}

describe("a tile's records", () => {
  it("lower the ground, and never raise it", () => {
    const data = tile(33000, 64, 0);
    lay(Buffer.concat([record(5, 32900), record(6, 33100)]), data, "7_0_0");

    expect(data.readUInt16BE(15)).toBe(32900);
    expect(data.readUInt16BE(18)).toBe(33000);
  });

  it("level the relief among tall buildings, and keep the building's mark", () => {
    const data = tile(33000, 12, 1);
    lay(Buffer.concat([record(5, 65535, 64), record(6, 65535, 9)]), data, "");

    expect([data[17] >> 1, data[17] & 1]).toEqual([64, 1]);
    expect(data[20] >> 1).toBe(12);
    expect(data.readUInt16BE(15)).toBe(33000);
  });

  it("paint the road in the lower half of the tile", () => {
    const data = tile(33000, 64, 0);
    const paint = (SIDE * SIDE + 5) * 3;
    lay(record(5, 65535, 0, 1), data, "");

    expect([...data.subarray(paint - 1, paint + 4)]).toEqual([
      0, 255, 255, 255, 0,
    ]);
  });

  it("are turned down off the tile, or with a relief there can't be", () => {
    const data = tile(33000, 64, 0);

    expect(() => lay(record(SIDE * SIDE, 0), data, "7_0_0")).toThrow("7_0_0");
    expect(() => lay(record(5, 0, 128), data, "7_0_0")).toThrow("7_0_0");
  });
});

describe("streets below a bridge", () => {
  const over = {
    bridge: true,
    path: [
      [0, 0],
      [50, 0],
    ],
  };

  it("are those it crosses, and not those it joins", () => {
    const below = {
      path: [
        [20, -30],
        [22, 30],
      ],
    };

    const on = {
      path: [
        [50, 0],
        [90, 0],
      ],
    };

    const beside = {
      path: [
        [0, 12],
        [50, 12],
      ],
    };

    expect(belowBridges([over, below, on, beside])).toEqual([below]);
  });

  it("leave out tunnels, which have their own levels", () => {
    const tunnel = {
      under: true,
      path: [
        [20, -30],
        [22, 30],
      ],
    };

    expect(belowBridges([over, tunnel])).toEqual([]);
  });
});

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

/** The seal's separate pieces in a square, by their corners: x, y and z, m. */
function pieces(key: string) {
  const file = `public/roads/wellington/streets/${key}.bin`;
  const bytes = new Uint8Array(gunzipSync(readFileSync(file)));
  const { geo } = decodeStreet(bytes.buffer, key);
  const at = geo.getAttribute("position");
  const faces = geo.index!.array;
  const parent = Array.from({ length: at.count }, (_, i) => i);

  const root = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];

    return i;
  };

  // Corners in the same place are one, whichever triangle they're in.
  const first = new Map<string, number>();

  for (const i of faces) {
    const place = at.getX(i).toFixed(2) + " " + at.getZ(i).toFixed(2);
    const same = first.get(place);

    if (same === undefined) first.set(place, i);
    else parent[root(i)] = root(same);
  }

  const areas = new Map<number, number>();

  for (let k = 0; k < faces.length; k += 3) {
    const [a, b, c] = [faces[k], faces[k + 1], faces[k + 2]];
    parent[root(a)] = parent[root(b)] = root(c);
  }

  for (let k = 0; k < faces.length; k += 3) {
    const [a, b, c] = [faces[k], faces[k + 1], faces[k + 2]];

    const area =
      (at.getX(b) - at.getX(a)) * (at.getZ(c) - at.getZ(a)) -
      (at.getX(c) - at.getX(a)) * (at.getZ(b) - at.getZ(a));

    areas.set(root(a), (areas.get(root(a)) ?? 0) + Math.abs(area) / 2);
  }

  const corners = new Map<number, number[][]>();

  for (const i of first.values()) {
    const own = corners.get(root(i)) ?? [];
    own.push([at.getX(i), at.getY(i), at.getZ(i)]);
    corners.set(root(i), own);
  }

  geo.dispose();

  return [...corners].map(([i, own]) => ({ area: areas.get(i)!, own }));
}

it("hangs no loose piece of seal over the ground", async () => {
  const { groundHeight, manifest } =
    await createGroundSampler("public/terrain");

  const roads = new Roads(
    json("public/roads/roads.json"),
    new TileIndex(manifest)
  );

  const SQUARE = 1024;
  const found: string[] = [];
  let loose = 0;

  for (const key of json("public/roads/wellington/manifest.json").survey
    .streets) {
    const edge = (v: number) => {
      const off = ((v % SQUARE) + SQUARE) % SQUARE;

      return off < 0.1 || off > SQUARE - 0.1;
    };

    for (const { area, own } of pieces(key)) {
      // One cut off by the square's edge carries on in the next.
      if (area > 300 || own.some(([x, , z]) => edge(x) || edge(z))) continue;
      loose++;
      const [x, y, z] = own.reduce((a, b) => (b[1] < a[1] ? b : a));
      let level = (await groundHeight(1748000 + x, 5428000 - z))!;
      level *= VERTICAL_SCALE;

      // A highway's shoulder is at its height, on a bank or not.
      for (const road of roads.carriageways)
        for (let i = 0; i < road.count; i++)
          if (Math.hypot(road.x[i] - x, road.z[i] - z) < 20)
            if (Math.abs(road.y[i] - y) < Math.abs(level - y))
              level = road.y[i];

      if (y - level > 1.5)
        found.push([key, x, z, y - level].map((v) => +v || v).join(" "));
    }
  }

  expect(loose).toBeGreaterThan(10);
  expect(found).toEqual([]);
});
