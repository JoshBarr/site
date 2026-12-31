import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { createGroundSampler } from "../../scripts/lib/geo.mjs";
import {
  decodeEdges,
  decodeStreet,
} from "../../scripts/traffic/surveyGeometry";
import { Roads } from "../../src/components/scene/traffic/roads";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { DECK_DEPTH } from "../../src/components/scene/traffic/pavement";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";

// The council's own models of bridges are left out of the city, so what the
// roads are drawn with has to have an underside and something to stand on.

const root = "public/roads/wellington";
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const unpack = (path: string) =>
  new Uint8Array(gunzipSync(readFileSync(root + "/" + path + ".bin"))).buffer;

type Point = [x: number, y: number, z: number];

const triples = (indices: ArrayLike<number>, at: (i: number) => Point) =>
  Array.from({ length: indices.length / 3 }, (_, i) =>
    [0, 1, 2].map((k) => at(indices[3 * i + k]))
  );

/** Whether a triangle's over a place, m. */
function covers(tri: Point[], x: number, z: number) {
  const sides = tri.map(([u, , v], k) => {
    const [p, , q] = tri[(k + 1) % 3];

    return Math.sign((p - u) * (z - v) - (q - v) * (x - u));
  });

  return sides.every((s) => s >= 0) || sides.every((s) => s <= 0);
}

/** What's added to a square's streets: islands, undersides, beams, columns. */
function added(key: string) {
  const { pilot } = decodeStreet(unpack("streets/" + key), key).data;

  if (!pilot) return { all: [], cast: [] };
  const { vertices: v } = pilot;

  const at = (i: number): Point => [
    v[6 * i] / 1000,
    v[6 * i + 1] / 1000,
    v[6 * i + 2] / 1000,
  ];

  return { all: triples(pilot.near, at), cast: triples(pilot.cast ?? [], at) };
}

interface End {
  x: number;
  z: number;
  foot: number;
  top: number;
}

/** The upright faces along a page's kerbs. */
function wallsOn(page: string) {
  const [px, pz] = page.split("_").map(Number);
  const geo = decodeEdges(unpack("edges/" + page), px, pz, true);
  const at = geo.getAttribute("position");
  const walls: End[][] = [];

  // Four corners a face. A wall's are two above two.
  for (let i = 0; i < at.count; i += 4) {
    const ends: End[] = [];

    for (let k = i; k < i + 4; k++) {
      const [x, y, z] = [at.getX(k), at.getY(k), at.getZ(k)];
      const end = ends.find((e) => Math.hypot(e.x - x, e.z - z) < 0.005);

      if (end) {
        end.foot = Math.min(end.foot, y);
        end.top = Math.max(end.top, y);
      } else ends.push({ x, z, foot: y, top: y });
    }

    if (ends.length === 2) walls.push(ends);
  }

  geo.dispose();

  return walls;
}

/** Those within reach of a place, m. */
function wallsNear(x: number, z: number, reach: number) {
  const pages = new Set(
    [-reach, reach].flatMap((u) =>
      [-reach, reach].map(
        (v) => Math.floor((x + u) / 256) + "_" + Math.floor((z + v) / 256)
      )
    )
  );

  return [...pages]
    .flatMap(wallsOn)
    .filter(([a]) => Math.hypot(a.x - x, a.z - z) < reach);
}

/** Places on city bridges, m from the scene's middle, and the deck's height. */
const BRIDGES: [string, string, number, number][] = [
  ["Aurora Terrace", "0_-1", 541, -500],
  ["Bolton Street", "0_-1", 529, -635],
  ["Hill Street", "0_-1", 513, -993],
  ["Hawkestone Street", "0_-2", 621, -1219],
  ["Molesworth Street", "0_-2", 905, -1520],
  ["Hobson Street", "1_-2", 1067, -1661],
];

describe("the bridges over the motorway", () => {
  it.each(BRIDGES)("holds up %s", (_name, key, x, z) => {
    const { cast } = added(key);

    const near = cast.filter((tri) =>
      tri.every(([u, , w]) => Math.hypot(u - x, w - z) < 22)
    );

    expect(near.length).toBeGreaterThan(0);
    const heights = near.flat().map(([, y]) => y);
    const deck = Math.max(...heights);
    // Down to the motorway, not only a slab.
    expect(deck - Math.min(...heights)).toBeGreaterThan(7);

    // Columns are upright, and a beam's bottom is under the slab's.
    const beam = near.filter((tri) => {
      const ys = tri.map(([, y]) => y);

      return (
        Math.max(...ys) - Math.min(...ys) < 1 &&
        deck - Math.max(...ys) > DECK_DEPTH
      );
    });

    expect(beam.length).toBeGreaterThan(0);
  });
});

it("stands nothing in the motorway's lanes, and leaves trucks room", () => {
  const { origin, ...rest } = json("public/terrain/manifest.json");

  const roads = new Roads(
    json("public/roads/roads.json"),
    new TileIndex({ origin, ...rest })
  );

  // Over the lanes, m: more than a kerb, and just over the tallest truck there
  // is (vehicles.ts). A corner at Clifton Terrace is this low in the survey.
  const [LOW, HIGH] = [0.6, 4];
  const CELL = 32;
  const stations = new Map<string, [number, number][]>();
  const cell = (v: number) => Math.floor(v / CELL);

  for (const [r, road] of roads.carriageways.entries())
    for (let i = 0; i < road.count - 1; i++) {
      if (road.flags[i] & roads.flags.tunnel) continue;
      const key = cell(road.x[i]) + "_" + cell(road.z[i]);
      const own = stations.get(key);

      if (own) own.push([r, i]);
      else stations.set(key, [[r, i]]);
    }

  const inLanes = ([x, y, z]: Point) => {
    for (let a = cell(x) - 1; a <= cell(x) + 1; a++)
      for (let b = cell(z) - 1; b <= cell(z) + 1; b++)
        for (const [r, i] of stations.get(a + "_" + b) ?? []) {
          const road = roads.carriageways[r];

          const [dx, dz] = [
            road.x[i + 1] - road.x[i],
            road.z[i + 1] - road.z[i],
          ];

          const [u, v] = [x - road.x[i], z - road.z[i]];
          const along = (u * dx + v * dz) / (dx * dx + dz * dz);

          if (along < 0 || along > 1) continue;
          const up = y - road.y[i] - along * (road.y[i + 1] - road.y[i]);

          if (up < LOW || up > HIGH) continue;
          const out = u * road.rightX[i] + v * road.rightZ[i] - road.kerbAt(i);

          if (out > 0.3 && out < road.total[i] * road.laneWidth[i] - 0.3)
            return true;
        }

    return false;
  };

  const found = new Set<string>();

  const look = (what: string, tris: Point[][]) => {
    for (const [a, b, c] of tris) {
      const longest = Math.max(
        ...[
          [a, b],
          [b, c],
          [c, a],
        ].map(([p, q]) => Math.hypot(...p.map((v, k) => v - q[k])))
      );

      const n = Math.min(Math.ceil(longest / 0.8), 40);

      if (![a, b, c].some(([x, , z]) => stations.has(cell(x) + "_" + cell(z))))
        continue;

      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const on = (k: number) =>
            a[k] + ((b[k] - a[k]) * i) / n + ((c[k] - a[k]) * j) / n;

          const p: Point = [on(0), on(1), on(2)];

          if (inLanes(p)) {
            found.add(what + " at " + p.map(Math.round).join());

            return;
          }
        }
    }
  };

  for (const key of json(root + "/manifest.json").survey.streets)
    look("street " + key, added(key).all);

  // Nor a kerb's own wall, where its street should have been a bridge. Lower
  // ones stand beside the lanes: by the Basin, one's a little over the line.
  const pages = new Set(
    [...stations.keys()].flatMap((key) => {
      const [u, v] = key.split("_").map(Number);

      return [-1, 1].flatMap((i) =>
        [-1, 1].map(
          (j) =>
            Math.floor(((u + i) * CELL) / 256) +
            "_" +
            Math.floor(((v + j) * CELL) / 256)
        )
      );
    })
  );

  for (const name of readdirSync(root + "/edges")) {
    const page = name.slice(0, -".bin".length);

    if (!pages.has(page)) continue;

    for (const [a, b] of wallsOn(page))
      if (Math.max(a.top - a.foot, b.top - b.foot) > 3)
        look("kerb " + page, [
          [
            [a.x, a.foot, a.z],
            [b.x, b.foot, b.z],
            [b.x, b.top, b.z],
          ],
          [
            [a.x, a.foot, a.z],
            [b.x, b.top, b.z],
            [a.x, a.top, a.z],
          ],
        ]);
  }

  expect([...found]).toEqual([]);
});

it("ends no wall of a bridge as a wedge hanging over the road below", async () => {
  const { groundHeight } = await createGroundSampler("public/terrain");
  const found: string[] = [];

  for (const [name, , x, z] of BRIDGES) {
    const walls = wallsNear(x, z, 45);

    for (const wall of walls) {
      const [short, tall] = wall.toSorted(
        (a, b) => a.top - a.foot - (b.top - b.foot)
      );

      if (tall.top - tall.foot < 5 || short.top - short.foot > 1.2) continue;
      const ground = await groundHeight(1748000 + short.x, 5428000 - short.z);

      // Down a bank, a wall's foot follows the ground up to nothing.
      if (short.foot - ground! * VERTICAL_SCALE < 2.5) continue;

      // Or there's a whole wall in front of it.
      const closed = walls.some((other) =>
        [short, tall].every((end) =>
          other.some(
            (e) =>
              Math.hypot(e.x - end.x, e.z - end.z) < 0.04 &&
              e.foot < tall.foot + 1
          )
        )
      );

      if (!closed)
        found.push([name, tall.x, tall.z, short.x, short.z].join(" "));
    }
  }

  expect(found).toEqual([]);
});

/**
 * Corners of bridges with a ramp under them, and a height between the two, m.
 * The council's seal for the ramp is joined to the bridge's there.
 */
const CORNERS: [string, number, number, number][] = [
  ["0_-2", 594.8, -1211.4, 26],
  ["0_-2", 885.8, -1537.2, 18],
  ["0_-2", 911.3, -1558.9, 18],
  ["3_-7", 3576.5, -7127, 145],
];

it("leaves no seal sticking out past a bridge's corners", () => {
  const found = CORNERS.filter(([key, x, z, height]) => {
    const { geo } = decodeStreet(unpack("streets/" + key), key);
    const at = geo.getAttribute("position");

    return triples(geo.index!.array, (i) => [
      at.getX(i),
      at.getY(i),
      at.getZ(i),
    ]).some((tri) => tri[0][1] > height * VERTICAL_SCALE && covers(tri, x, z));
  });

  expect(found).toEqual([]);
});

it("carries a bridge's parapet on over a ramp", () => {
  // Along the parapet between two of its corners, where the ramp's under it.
  const places = [
    ["Hawkestone Street", 596.4, -1212.3, 26],
    ["Molesworth Street", 883, -1537.6, 18],
    ["Molesworth Street", 911.4, -1562, 18],
  ] as const;

  const open = places.filter(
    ([, x, z, height]) =>
      !wallsNear(x, z, 12).some(([a, b]) => {
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
        const at = Math.min(Math.max(t, 0), 1);

        return (
          Math.min(a.foot, b.foot) > height * VERTICAL_SCALE &&
          Math.hypot(a.x + at * dx - x, a.z + at * dz - z) < 0.9
        );
      })
  );

  expect(open).toEqual([]);
});

it("buries nothing deep under the ground", async () => {
  const { groundHeight } = await createGroundSampler("public/terrain");
  const found = new Set<string>();

  for (const key of json(root + "/manifest.json").survey.streets)
    for (const tri of added(key).cast) {
      const [x, , z] = [0, 1, 2].map(
        (k) => (tri[0][k] + tri[1][k] + tri[2][k]) / 3
      );

      const top = Math.max(...tri.map(([, y]) => y));
      const ground = await groundHeight(1748000 + x, 5428000 - z);

      // The survey's ground, before the cuttings the streets are laid in.
      if (top < ground! * VERTICAL_SCALE - 6)
        found.add(key + " at " + [x, top, z].map(Math.round).join());
    }

  expect([...found]).toEqual([]);
});

it("draws the city's bridges as wide as they are", () => {
  // Kerb to kerb with both footpaths and parapets, off the council's models.
  for (const [id, key, wide] of [
    [18757174, "0_-1", 14.2],
    [16722651, "0_-1", 15.2],
    [197304904, "1_-2", 13.4],
  ] as const) {
    const { data } = decodeStreet(unpack("streets/" + key), key);
    const road = data.roads.find((r) => r.id === id && r.deck)!;
    expect(road.pilotWalks).toBe(true);
    const half = Math.hypot(road.rows[2], road.rows[3]) / 10;
    expect(2 * half).toBeGreaterThan(wide - 5.6);
    expect(2 * half).toBeLessThan(wide - 2);

    // A footpath either side at the middle of it, just over its own kerb.
    const mid = 9 * Math.floor(road.rows.length / 18);

    // Between two rows, clear of the seam.
    const [x, z, dx, dz] = [0, 1, 2, 3].map(
      (k) => (0.6 * road.rows[mid + k] + 0.4 * road.rows[mid + 9 + k]) / 10
    );

    const beside = 1 + 0.8 / half;

    for (const [side, column] of [
      [-1, 4],
      [1, 6],
    ]) {
      // The street climbs between them.
      const kerbs = [mid, mid + 9].map(
        (row) => (road.rows[row + column] / 100) * VERTICAL_SCALE
      );

      const [low, high] = [Math.min(...kerbs), Math.max(...kerbs)];

      const paving = added(key).all.filter(
        (tri) =>
          tri.every(([, y]) => y > low + 0.1 && y < high + 0.6) &&
          covers(tri, x + side * beside * dx, z + side * beside * dz)
      );

      expect(paving.length).toBeGreaterThan(0);
    }
  }
});
