import { readFileSync } from "node:fs";
import {
  checkOverpasses,
  checkConnections,
  lowerRoutes,
} from "../../scripts/traffic/overpasses.mjs";
import { describe, expect, it } from "vitest";
import {
  clearUnderpasses,
  TileIndex,
} from "../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { rampMerges } from "../../scripts/traffic/merges.mjs";
import {
  RampMerges,
  MERGE_BLEND,
  taperWidth,
  type RampMerge,
} from "../../src/components/scene/traffic/merges";
import {
  createRoadChunks,
  rampSurface,
} from "../../src/components/scene/traffic/geometry";
import { Roads } from "../../src/components/scene/traffic/roads";
import { buildStreets } from "../../src/components/scene/traffic/streets";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import { clearRoads } from "../../scripts/trees/clearRoads";
import { roadBores } from "../../src/components/scene/tunnels/bores";
import {
  createPortals,
  createLinings,
  ROAD,
} from "../../src/components/scene/tunnels/geometry";

// Exercise published assets in CI, without the terrain caches, a running
// scene, network or GPU. The IDs are from the Wellington OSM road extract.
const read = (path: string) =>
  JSON.parse(readFileSync("public/" + path + ".json", "utf8"));

const index = new TileIndex(read("terrain/manifest"));
const highway = new Roads(read("roads/roads"), index);

type Part = {
  id: number;
  lanes: number;
  paint: boolean;
  bridge?: boolean;
  piers?: number[];
  rows: number[];
  counts?: number[];
};

const parts: Part[] = [];
const tracks: number[][] = [];

for (const name of [
  "0_-1",
  "0_-2",
  "1_-2",
  "6_-17",
  "6_-16",
  "1_-3",
  "19_-15",
]) {
  const tile = read("roads/streets/" + name);
  parts.push(...tile.roads);

  for (const { points: p } of tile.tracks) {
    for (let i = 5; i < p.length; i += 5) {
      const steps = Math.max(
        1,
        Math.ceil(Math.hypot(p[i] - p[i - 5], p[i + 1] - p[i - 4]) / 20)
      );

      for (let j = 0; j < steps; j++)
        tracks.push(
          [0, 1, 2].map(
            (k) => p[i - 5 + k] + ((p[i + k] - p[i - 5 + k]) * j) / steps
          )
        );
    }
  }
}

function way(id: number) {
  const pieces = parts
    .filter((p) => p.id === id)
    .sort((a, b) => a.rows[7] - b.rows[7]);

  expect(pieces.length, "Missing OSM way " + id).toBeGreaterThan(0);
  const rows: number[] = [];
  const counts: number[] = [];

  for (const part of pieces) {
    if (rows.length) expect(part.rows.slice(0, 9)).toEqual(rows.slice(-9));

    if (part.counts) counts.push(...part.counts.slice(rows.length ? 1 : 0));
    rows.push(...part.rows.slice(rows.length ? 9 : 0));
  }

  return { ...pieces[0], rows, counts: counts.length ? counts : undefined };
}

function mainline(r: number[], i: number) {
  const width = Math.hypot(r[i + 2], r[i + 3]);
  const at = { s: 0, i: 0, lateral: 0, carriageway: 0 };

  return highway.find(
    r[i] / 10,
    (r[i + 5] / 100) * VERTICAL_SCALE + 0.19,
    r[i + 1] / 10,
    -r[i + 3] / width,
    r[i + 2] / width,
    at
  );
}

describe("Wellington urban motorway exits", () => {
  for (const [name, ids, lanes] of [
    ["The Terrace", [5184419, 367071111, 226021629, 482966388], [1, 2, 2, 3]],
    [
      "Tinakori Road",
      [16723511, 167047133, 167047134, 815012414],
      [1, 1, 2, 2],
    ],
    [
      "Murphy Street",
      [5184820, 1464300496, 1464300497, 226021570],
      [1, 1, 1, 1],
    ],
  ] as const) {
    it(
      name + " has a continuous marked exit, including across tile boundaries",
      () => {
        const chain = ids.map(way);
        expect(chain.map((p) => p.lanes)).toEqual(lanes);
        expect(mainline(chain[0].rows, 0)).toBe(true);
        expect(
          chain.some(({ rows }) => rows.some((v, i) => i % 9 === 8 && v === 1))
        ).toBe(true);

        for (const [i, part] of chain.entries()) {
          const r = part.rows;

          if (i) {
            const prev = chain[i - 1].rows;

            if (part.lanes !== chain[i - 1].lanes) {
              expect(part.counts?.[0]).toBe(chain[i - 1].lanes);
              expect(part.counts?.some((n) => !Number.isInteger(n))).toBe(true);
              expect(part.counts?.at(-1)).toBe(part.lanes);
            }

            expect(r.slice(0, 2)).toEqual(prev.slice(-9, -7));
            expect(Math.abs(r[5] - prev.at(-4)!)).toBeLessThan(20);
            expect(
              Math.abs(
                Math.hypot(r[2], r[3]) - Math.hypot(prev.at(-7)!, prev.at(-6)!)
              )
            ).toBeLessThan(2);
          }

          expect(part.paint).toBe(true);

          for (let j = 9; j < r.length; j += 9) {
            const run = r[j + 7] - r[j - 2];
            expect(Math.abs(r[j + 5] - r[j - 4])).toBeLessThan(1.8 * run + 2);
          }
        }
      }
    );
  }
});

describe("motorway ramp tapers", () => {
  const published: RampMerge[] = read("roads/streets/manifest").merges;
  const joins = new RampMerges(highway, published);

  it("tapers from zero to full width and keeps surveyed ramp levels beyond the blend", () => {
    for (const merge of published) {
      const { start, fork, width, id, cut } = merge;
      const c = highway.carriageways.find((c) => c.name === merge.road)!;
      expect(Math.abs(taperWidth(c, merge, start))).toBe(0);
      expect(taperWidth(c, merge, fork)).toBeCloseTo(width);
      const original = parts.find((p) => p.id === id);

      if (!original) continue;
      const [strip] = joins.trim([original]);

      if (!strip) continue;

      for (let i = 0; i < strip.rows.length; i += 9) {
        const distance = strip.rows[i + 7];

        if (Math.abs(distance - cut) < MERGE_BLEND * 10) continue;

        const row =
          original.rows.findIndex((v, j) => j % 9 === 7 && v === distance) - 7;

        expect(strip.rows.slice(i + 4, i + 7)).toEqual(
          original.rows.slice(row + 4, row + 7)
        );
      }
    }
  });
  it("rebuilds the Aotea Quay joins and follows the Murphy Street exit across ways", () => {
    const rebuilt = rampMerges(highway, [{ roads: parts }]);

    for (const id of [5184071, 156110102, 1464300497]) {
      const merge = rebuilt.find((m) => m.id === id);
      expect(merge).toBeDefined();
      expect(published).toContainEqual(merge);
    }

    expect(
      joins.trim(parts.filter((p) => [5184820, 1464300496].includes(p.id)))
    ).toEqual([]);
    // The local ramp directly under the viaduct retains its own profile.
    const lower = way(76185419);
    expect(joins.trim([lower])[0]).toBe(lower);
  });

  for (const [name, id, step] of [
    ["Aotea Quay exit", 5184071, 1],
    ["Aotea Quay entry", 156110102, -1],
    ["Clifton Terrace entry", 367071113, -1],
  ] as const) {
    it(
      name +
        " meets both edges of the widened deck with no wall through the lane",
      () => {
        const { road, start, fork, width, cut } = published.find(
          (m) => m.id === id
        )!;

        const c = highway.carriageways.find((c) => c.name === road)!;
        expect(Math.sign(fork - start)).toBe(step);
        const [strip] = joins.trim([way(id)]);
        const r = strip.rows;
        expect(step > 0 ? r[7] : r.at(-2)).toBe(cut);

        const { geometry } = buildStreets({
          roads: [strip],
          tracks: [],
          corners: [],
        });

        const p = geometry.getAttribute("position");
        const base = step > 0 ? 0 : r.length / 3 - 3;

        const x = c.x[fork],
          z = c.z[fork];

        const chunk = createRoadChunks(highway, joins).find(
          ({ box }) =>
            box.min.x <= x && box.max.x >= x && box.min.z <= z && box.max.z >= z
        )!;

        const { ground, decks } = chunk.build();
        const positions = decks!.getAttribute("position");
        const part = decks!.getAttribute("part");
        const mark = decks!.getAttribute("mark");
        const asphalt = new Set<string>();

        for (let i = 0; i < positions.count; i++) {
          if (!part.getX(i)) {
            asphalt.add(
              [positions.getX(i), positions.getY(i), positions.getZ(i)].join()
            );
          } else if (
            mark.getW(i) > 1.5 &&
            Math.abs(mark.getY(i) - c.s[fork - step]) < 0.01
          ) {
            // Only the widened shoulder and median may have a wall.
            const j = fork - step;

            const lateral =
              (positions.getX(i) - c.x[j]) * c.rightX[j] +
              (positions.getZ(i) - c.z[j]) * c.rightZ[j];

            expect(lateral < c.leftEdge(j) - 0.1 || lateral > 0).toBe(true);
          }
        }

        for (const i of [base, base + 2])
          expect(asphalt.has([p.getX(i), p.getY(i), p.getZ(i)].join())).toBe(
            true
          );

        const surface = new Asphalt();
        const taper = rampSurface(joins);
        surface.add(taper);
        surface.add(geometry);
        const middle = c.leftEdge(fork) - width / 2;

        for (const d of [-1, 1]) {
          const level = surface.height(
            x + c.rightX[fork] * middle + d * c.rightZ[fork],
            z + c.rightZ[fork] * middle - d * c.rightX[fork],
            -100
          );

          expect(Math.abs(level - c.y[fork])).toBeLessThan(0.1);
        }

        taper.dispose();
        geometry.dispose();
        ground?.dispose();
        decks?.dispose();
      }
    );
  }
});

// Centre heights in real metres, from the WCC decks and LINZ surface
// model. A plausible deck and a plausible track can be on different levels.
for (const [name, id, min, max] of [
  ["The Ramp, Porirua", 212195224, 6, 9],
  ["Bolton", 18757628, 35, 37],
  ["Aurora", 18757174, 33, 36],
  ["Hill", 16722651, 36, 38],
  ["Hawkestone", 48951537, 28, 30],
  ["Hobson", 197304904, 20, 21],
  ["Murphy", 580600834, 21, 23],
  ["Molesworth", 352817965, 21, 23],
  ["Tinakori", 167047133, 30.7, 32],
  ["Terrace", 367071111, 26, 28],
  ["Clifton", 367071113, 34, 37],
] as const) {
  it(name + " has marked asphalt and traffic on the deck", () => {
    const part = way(id);
    expect(part.bridge).toBe(true);
    const { rows: r } = part;

    const { geometry } = buildStreets({
      roads: [part],
      tracks: [],
      corners: [],
    });

    const mark = geometry.getAttribute("mark");
    const mid = Math.floor(r.length / 18);
    const y = geometry.getAttribute("position").getY(mid * 3 + 1);
    expect(y).toBeGreaterThan(min * VERTICAL_SCALE);
    expect(y).toBeLessThan(max * VERTICAL_SCALE + 0.25);
    expect(mark.getW(mid * 3)).toBe(0);
    expect(mark.getX(mid * 3 + 2)).toBeGreaterThanOrEqual(1);

    for (let i = 9; i < r.length - 9; i += 9) {
      const width = Math.hypot(r[i + 2], r[i + 3]);
      expect(
        // At the end of Clifton the highway takes over. An unmarked
        // station is only exempt if the mainline really runs through it.
        (!r[i + 8] && mainline(r, i)) ||
          tracks.some(
            ([x, z, h]) =>
              Math.abs(h - r[i + 5]) < 65 &&
              (x - r[i]) ** 2 + (z - r[i + 1]) ** 2 < width ** 2
          ),
        name + " at " + r[i + 7] / 10 + " m"
      ).toBe(true);
    }

    geometry.dispose();
  });
}

it("carries The Ramp above both Porirua tracks and the continuation above SH59", async () => {
  const near = await lowerRoutes(index.manifest, read("roads/roads"));
  const bridge = way(212195224);
  const over59 = way(18875448);
  expect(bridge.piers?.length).toBeGreaterThanOrEqual(4);
  const issues: unknown[] = [];
  expect(checkOverpasses([bridge, over59], near, issues)).toEqual({
    railCrossings: 2,
    rampHighwayCrossings: 2,
  });
  expect(issues).toEqual([]);
  // Reproduce a bare-earth deck at the stream crossing. The checker
  // must reject the bad profile even if its OSM bridge flag survives.
  const flat = bridge.rows.map((v, k) => (k % 9 >= 4 && k % 9 <= 6 ? 250 : v));
  checkOverpasses([{ ...bridge, rows: flat }], near, issues);
  expect(issues).toContainEqual(
    expect.objectContaining({ id: 212195224, kind: "rail bridge clearance" })
  );
});

it("catches an upper deck copied onto the road below it", async () => {
  const near = await lowerRoutes(index.manifest, read("roads/roads"));

  const ferry = way(121062289),
    hutt = way(1414811018),
    lyttelton = way(819158196);

  const spans = [way(17336682), way(17336742)];
  const issues: unknown[] = [];
  expect(
    checkConnections([ferry, hutt, lyttelton, ...spans], near, issues)
  ).toMatchObject({
    underpasses: 2,
    highwayUnderpasses: 2,
    streetUnderpasses: 2,
  });
  expect(issues).toEqual([]);

  const raised = [ferry, hutt, lyttelton].map((p) => ({
    ...p,
    rows: p.rows.map((v, k) => (k % 9 === 5 ? v + 1000 : v)),
  }));

  checkConnections([...raised, ...spans], near, issues);

  for (const kind of ["highway", "rail", "street"])
    expect(issues).toContainEqual(
      expect.objectContaining({ kind: kind + " underpass clearance" })
    );
});

it("checks at-grade rail crossings and motorway handovers independently", async () => {
  const near = await lowerRoutes(index.manifest, read("roads/roads"));
  const roads = [way(121062283), way(17336754)];
  const issues: unknown[] = [];
  expect(checkConnections(roads, near, issues)).toMatchObject({
    levelCrossings: 1,
    highwayJoins: 1,
  });
  expect(issues).toEqual([]);

  const raised = roads.map((p) => ({
    ...p,
    rows: p.rows.map((v, k) => (k % 9 === 5 ? v + 50 : v)),
  }));

  checkConnections(raised, near, issues);

  for (const kind of ["level crossing step", "highway join"])
    expect(issues).toContainEqual(expect.objectContaining({ kind }));
});

it("leaves rails laid in a street, as it's drawn, to their own check", async () => {
  const near = await lowerRoutes(index.manifest, read("roads/roads"));
  const wharf = way(185981657);
  const raised = wharf.rows.map((v, k) => (k % 9 === 5 ? v + 50 : v));
  const issues: unknown[] = [];

  expect(
    checkConnections([{ ...wharf, rows: raised }], near, issues)
  ).toMatchObject({ levelCrossings: 1 });
  expect(issues).toEqual([]);
});

it("rejects a pier blocking Lyttelton Avenue", async () => {
  const near = await lowerRoutes(index.manifest, read("roads/roads"));

  const bridge = way(17336682),
    street = way(819158196);

  const issues: unknown[] = [];
  expect(bridge.piers?.length).toBeGreaterThan(0);
  checkOverpasses([bridge, street], near, issues);
  expect(issues).toEqual([]);

  const station =
    bridge.rows.findIndex((v, i) => i % 9 === 0 && Math.abs(v - 66400) < 25) /
    9;

  expect(station).toBeGreaterThan(0);
  checkOverpasses([{ ...bridge, piers: [station, 0] }, street], near, issues);
  expect(issues).toContainEqual(
    expect.objectContaining({ kind: "pier obstruction" })
  );
});

it("keeps the two decks separate where Tinakori Road passes under Hill Street", () => {
  const surface = new Asphalt();

  const { geometry } = buildStreets({
    roads: [way(167047134), way(16722651)],
    tracks: [],
    corners: [],
  });

  surface.add(geometry);
  const y = (h: number) => surface.height(491, -994, h * VERTICAL_SCALE);
  expect(y(37) - y(31)).toBeGreaterThan(5);
  expect(y(31)).toBeGreaterThan(31 * VERTICAL_SCALE);
  geometry.dispose();
});

it("has an open, lined, three-lane Terrace Tunnel connected to SH1 at both ends", () => {
  const file = read("tunnels/tunnels");

  const bore = roadBores(file, index)[
    file.tunnels.findIndex((t: { name: string }) => t.name === "Terrace Tunnel")
  ];

  expect(bore.lanes).toBe(3);

  for (const { geometry } of createPortals([bore])) {
    const mark = geometry.getAttribute("mark");

    for (let i = 0; i < mark.count; i++) expect(mark.getX(i)).toBe(0);
  }

  const lining = createLinings([bore]);
  const part = lining.getAttribute("part");
  expect(Array.from(part.array).filter((v) => v === ROAD)).toHaveLength(
    (bore.points.length - 1) * 6
  );

  for (const [x, y, z] of [bore.points[0], bore.points.at(-1)!]) {
    for (const name of ["SH1N", "SH1S"]) {
      const road = highway.carriageways.find((c) => c.name === name)!;

      const i = road.x.findIndex(
        (e, k) => Math.hypot(e - x, road.z[k] - z) < 0.2
      );

      expect(i).toBeGreaterThan(0);
      expect(Math.abs(road.y[i] - y)).toBeLessThan(0.2);
      expect(
        (road.flags[i] ^ road.flags[i - 1]) & highway.flags.tunnel
      ).toBeTruthy();

      for (let k = i - 8; k <= i + 8; k++) {
        expect(
          Math.abs(road.laneCentre(k, 0) - road.laneCentre(k - 1, 0))
        ).toBeLessThan(1.25);
      }
    }
  }
});

it("applies tree exclusions with original indices even across LOD bands", () => {
  const data = new Uint16Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  expect(Array.from(clearRoads(data, 12, [3, 12, 14, 22]))).toEqual([
    5, 6, 7, 8,
  ]);
});

it("keeps the lower ramps clear under Hawkestone and Molesworth", () => {
  for (const [id, x, z, max] of [
    [226021565, 605, -1225, 22],
    [226021572, 896, -1548, 15],
  ]) {
    const { rows } = way(id);

    const i = rows.findIndex(
      (v, j) => j % 9 === 0 && Math.hypot(v / 10 - x, rows[j + 1] / 10 - z) < 3
    );

    expect(i).toBeGreaterThan(0);
    expect(rows[i + 5] / 100).toBeLessThan(max);
    const level = index.maxLevel;
    const size = index.tileSize(level);

    const tile = index.get(
      level,
      Math.floor(x / size) + 2 ** (level - 1),
      Math.floor(z / size) + 2 ** (level - 1)
    )!;

    const [west, north] = index.tileOrigin(level, tile.x, tile.y);
    const { apron, tileCells, encoding } = index.manifest;
    const pixel = (v: number) => Math.round((v * tileCells) / size) + apron;
    const k = 2 * (pixel(z - north) * index.samples + pixel(x - west));
    const data = new Uint8Array(index.samples ** 2 * 2).fill(255);
    clearUnderpasses(index, tile, data);
    expect(
      ((data[k] << 8) | data[k + 1]) / encoding.scale - encoding.offset
    ).toBeLessThan(max);
    expect(data[0]).toBe(255);
  }
});
