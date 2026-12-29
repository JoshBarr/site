import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { createGroundSampler } from "../../scripts/lib/geo.mjs";
import { decodeStreet } from "../../scripts/traffic/surveyGeometry";
import { STREET_TOP } from "../../src/components/scene/traffic/pavement";
import {
  buildStreets,
  type StreetFile,
} from "../../src/components/scene/traffic/streets";

interface Published {
  id: number;
  bridge?: boolean;
  deck?: boolean;
  surveyDeck?: boolean;
  fill?: number[];
  rows: number[];
}

/** A street 6 m wide heading east, a cross-section every 10 m, 10 m up. */
const street = (fill?: number[]): StreetFile => ({
  roads: [
    {
      paint: false,
      fill,
      rows: [0, 1, 2].flatMap((i) => [
        i * 100,
        0,
        0,
        -30,
        1000,
        1000,
        1000,
        i * 100,
        1,
      ]),
    },
  ],
  corners: [],
  tracks: [],
});

/** Which ways the upright faces across the road look, at each end. */
function across(file: StreetFile) {
  const { geometry } = buildStreets(file);

  const at = geometry.getAttribute("position"),
    index = geometry.getIndex()!;

  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const faces: [number, number][] = [];

  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(at, index.getX(i));
    b.fromBufferAttribute(at, index.getX(i + 1)).sub(a);
    c.fromBufferAttribute(at, index.getX(i + 2)).sub(a);
    const normal = b.cross(c).normalize();

    if (Math.abs(normal.x) > 0.9) faces.push([a.x, Math.sign(normal.x)]);
  }

  return faces;
}

describe("the walls under a street", () => {
  it("closes a high approach across its end, facing out", () => {
    expect(across(street([1, 20, 2, 30]))).toEqual([
      [20, 1],
      [20, 1],
    ]);
    expect(across(street([0, 30, 1, 20]))).toEqual([
      [0, -1],
      [0, -1],
    ]);
  });

  it("leaves the end open where the road's near the ground", () => {
    expect(across(street([1, 9, 2, 7]))).toEqual([]);
    expect(across(street())).toEqual([]);
  });

  it("reaches the ground wherever a street meets a bridge", async () => {
    const dir = "public/roads/streets/";
    const { groundHeight } = await createGroundSampler("public/terrain");

    const survey = "public/roads/wellington/";

    const surveyed = new Set<string>(
      JSON.parse(readFileSync(survey + "manifest.json", "utf8")).survey.streets
    );

    // As drawn: the surveyed squares carry their own copy of these streets.
    const roads: Published[] = readdirSync(dir)
      .filter((name) => /^-?\d+_-?\d+\.json$/.test(name))
      .flatMap((name) => {
        const key = name.slice(0, -".json".length);

        if (!surveyed.has(key))
          return JSON.parse(readFileSync(dir + name, "utf8")).roads;

        const packed = gunzipSync(
          readFileSync(survey + "streets/" + key + ".bin")
        );

        return decodeStreet(new Uint8Array(packed).buffer, key).data.roads;
      });

    const place = (rows: number[], k: number) =>
      `${rows[9 * k]},${rows[9 * k + 1]}`;

    const ends = new Set<string>();

    for (const { bridge, rows } of roads)
      if (bridge)
        ends.add(place(rows, 0)).add(place(rows, rows.length / 9 - 1));

    let met = 0;
    const open: string[] = [];

    for (const { id, deck, surveyDeck, fill = [], rows } of roads) {
      if (deck || surveyDeck) continue;

      for (const k of new Set([0, rows.length / 9 - 1])) {
        if (!ends.has(place(rows, k))) continue;
        met++;
        const n = fill.findIndex((v, i) => i % 2 === 0 && v === k);
        const wall = n < 0 ? 0 : fill[n + 1] / 10;
        const [x, z, dx, dz, left, , right] = rows.slice(9 * k, 9 * k + 9);

        for (const [side, level] of [
          [-1, left],
          [1, right],
        ]) {
          const ground = await groundHeight(
            1748000 + (x + side * dx) / 10,
            5428000 - (z + side * dz) / 10
          );

          // The street's drawn a little above its level, and a step that
          // small is hidden by the verge.
          if (level / 100 - wall - ground! > 0.25 + STREET_TOP / 10)
            open.push(
              `${id} ${side} ${(level / 100 - wall - ground!).toFixed(1)} m`
            );
        }
      }
    }

    expect(met).toBeGreaterThan(100);
    expect(open).toEqual([]);
  });
});
