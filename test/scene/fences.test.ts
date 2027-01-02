import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  classify,
  corners,
  densify,
  encodeChunks,
  inGrounds,
  onCampus,
  inside,
  mostlyIn,
  parseHeight,
  retained,
  runs,
  thin,
} from "../../scripts/details/build_fences.mjs";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import {
  isSolid,
  KIND,
  type Kind,
  parseFences,
  splitYards,
  type FencesManifest,
} from "../../src/components/scene/fences/file";
import {
  BOARDS,
  createChunkGeometry,
  fenceBounds,
  fenceRanges,
  MAX_REACH,
  WATER,
} from "../../src/components/scene/fences/geometry";

// The fences layer: what the build makes of OpenStreetMap's tags and lines,
// the tiles' encoding there and back, and the geometry the scene builds
// from a chunk.

const ENCODING = { offset: 1000, scale: 32 };
const ORIGIN = [1748000, 5428000];

describe("the build", () => {
  it("reads heights in metres, centimetres and feet", () => {
    expect(parseHeight("1.8")).toBe(1.8);
    expect(parseHeight("1.2 m")).toBe(1.2);
    expect(parseHeight("180 cm")).toBeCloseTo(1.8);
    expect(parseHeight("6'")).toBeCloseTo(1.83, 2);
    expect(parseHeight("tall")).toBeNull();
    // Past a fence's height a tag's a mistake.
    expect(parseHeight("12")).toBeNull();
  });

  it("tells fences by what they're made of, and guesses by where", () => {
    expect(
      classify({ barrier: "fence", fence_type: "chain_link" }, true).kind
    ).toBe("chain");
    expect(
      classify({ barrier: "fence", fence_type: "barbed_wire" }, true).kind
    ).toBe("wire");
    expect(classify({ barrier: "fence", fence_type: "wood" }, false).kind).toBe(
      "paling"
    );
    expect(
      classify({ barrier: "fence", fence_type: "railing" }, true).kind
    ).toBe("railing");
    expect(
      classify({ barrier: "fence", fence_type: "concrete" }, true).kind
    ).toBe("wall");
    expect(
      classify({ barrier: "fence", fence_type: "predator_proof" }, false)
    ).toEqual({ kind: "chain", height: 2.2 });
    // Untyped: a boundary fence among houses, post-and-wire out of town.
    expect(classify({ barrier: "fence" }, true)).toEqual({
      kind: "paling",
      height: 1.8,
    });
    expect(classify({ barrier: "fence" }, false)).toEqual({
      kind: "wire",
      height: 1.1,
    });
    // But a railing round a public building, unless it says.
    expect(classify({ barrier: "fence" }, true, true)).toEqual({
      kind: "railing",
      height: 1.1,
    });
    expect(
      classify({ barrier: "fence", fence_type: "wood" }, true, true).kind
    ).toBe("paling");
    expect(classify({ barrier: "hedge", height: "2.5" }, true)).toEqual({
      kind: "hedge",
      height: 2.5,
    });
    expect(classify({ barrier: "guard_rail" }, false).kind).toBe("guard");
    // A retaining wall's height comes from the ground's step.
    expect(classify({ barrier: "retaining_wall" }, true)).toEqual({
      kind: "retaining",
      height: null,
    });
  });

  it("adds points so no piece is longer than the step", () => {
    const points = densify(
      [
        [0, 0],
        [10, 0],
        [10, 3],
      ],
      4
    );

    expect(points).toHaveLength(1 + 3 + 1);
    expect(points[1]).toEqual([10 / 3, 0]);
    expect(points.at(-1)).toEqual([10, 3]);
  });

  it("breaks a line where a piece isn't kept", () => {
    const points = [[0], [1], [2], [3], [4], [5]];
    // Not the piece from 2 to 3.
    const kept = runs(points, (a: number[]) => a[0] !== 2);

    expect(kept).toEqual([
      [[0], [1], [2]],
      [[3], [4], [5]],
    ]);
  });

  it("stands a retaining wall's top level with the bank it holds", () => {
    /** Its top at each point, as drawn. */
    const tops = ({ height, ground }: ReturnType<typeof retained>) =>
      ground.map((h: number) => h * VERTICAL_SCALE + height / 2);

    // Three metres of bank, on a hill, with the line wandering across it.
    const hill = [10, 11, 12, 13];
    const line = [10, 14, 12, 15.5];

    const wall = retained(
      line,
      hill.map((h) => [h, h + 3])
    );

    expect(wall.height).toBeCloseTo(3 * VERTICAL_SCALE);

    tops(wall).forEach((top, i) =>
      expect(top).toBeCloseTo((hill[i] + 3) * VERTICAL_SCALE)
    );

    // A cliff is more than it could hold: it's on the ground where it's drawn.
    const cliff = [
      [0, 12],
      [0, 12],
    ];

    const [low, middle, high] = [0, 6, 12].map((on) =>
      retained([on, on], cliff)
    );

    expect(tops(low)[0]).toBeCloseTo(low.height);
    expect(tops(middle)[0]).toBeCloseTo(6 * VERTICAL_SCALE + 2);
    expect(tops(high)[0]).toBeCloseTo(12 * VERTICAL_SCALE);

    // What the map says of its height comes first.
    expect(retained([5, 5], cliff, 1.5).height).toBe(1.5);
  });

  it("drops the points a straight fence's ground runs straight past", () => {
    const along = (heights: number[]) => heights.map((h, i) => [i * 4, 0, h]);

    // A steady slope needs its ends alone, give or take a few centimetres.
    expect(thin(along([10, 11.04, 11.97, 13]), 0.06)).toEqual([
      [0, 0, 10],
      [12, 0, 13],
    ]);
    // A bank keeps its foot and its top.
    expect(
      thin(along([10, 10, 12, 12, 12]), 0.06).map((p: number[]) => p[0])
    ).toEqual([0, 4, 8, 16]);
  });

  it("turns a square's corners round its middle, anticlockwise", () => {
    const round = corners([100, 50], 6, 2, Math.PI / 2);

    const expected = [
      [101, 47],
      [101, 53],
      [99, 53],
      [99, 47],
    ];

    round.forEach((corner: number[], i: number) => {
      expect(corner[0]).toBeCloseTo(expected[i][0]);
      expect(corner[1]).toBeCloseTo(expected[i][1]);
    });
  });

  it("finds a point in a footprint far from the origin", () => {
    const ring = [
      [1750000, 5430000],
      [1750010, 5430000],
      [1750010, 5430010],
      [1750000, 5430010],
    ];

    expect(inside(ring, 1750005, 5430005)).toBe(true);
    expect(inside(ring, 1750011, 5430005)).toBe(false);
  });

  it("drops the photos' fences round a public building, but not a neighbour's", () => {
    const square = (e: number, n: number) => [
      [e, n],
      [e + 20, n],
      [e + 20, n + 20],
      [e, n + 20],
    ];

    const church = square(0, 0);
    const house = square(30, 0);

    // In front of the church, and well up the street from it.
    expect(inGrounds([10, -5], [church], [church, house])).toBe(true);
    expect(inGrounds([10, -16], [church], [church, house])).toBe(false);
    // Between the two, on the church's side and on the house's.
    expect(inGrounds([23, 10], [church], [church, house])).toBe(true);
    expect(inGrounds([27, 10], [church], [church, house])).toBe(false);
    expect(inGrounds([10, -5], [], [house])).toBe(false);
  });

  it("drops what the photos show running into a switchyard, but not up to it", () => {
    const yard = [
      [0, 0],
      [60, 0],
      [60, 40],
      [0, 40],
    ];

    const line = (from: number, to: number) =>
      densify(
        [
          [from, 20],
          [to, 20],
        ],
        2
      );

    expect(mostlyIn(line(40, 80), [yard])).toBe(true);
    expect(mostlyIn(line(55, 95), [yard])).toBe(false);
    expect(mostlyIn(line(70, 95), [yard])).toBe(false);
    expect(mostlyIn(line(40, 80), [])).toBe(false);
  });

  it("leaves out what's read as one inside a campus, but not along its edge", () => {
    const campus = {
      ring: [
        [0, 0],
        [100, 0],
        [100, 80],
        [0, 80],
      ],
    };

    expect(onCampus([50, 40], [campus])).toBe(true);
    expect(onCampus([50, 2], [campus])).toBe(false);
    expect(onCampus([50, -5], [campus])).toBe(false);
    expect(onCampus([50, 40], [])).toBe(false);
  });

  it("writes chunks the scene reads back to a few millimetres", () => {
    const [e, n] = [ORIGIN[0] + 300, ORIGIN[1] - 100];

    const points = [
      [e, n, 12.3],
      [e + 4, n, 12.9],
      // Past the chunk's edge, as a piece's end can be.
      [e - 3, n + 2, 11.5],
    ];

    const bytes = encodeChunks(
      [{ cell: [1, 0], lines: [{ kind: KIND.hedge, height: 1.6, points }] }],
      ORIGIN,
      ENCODING
    );

    const file = parseFences(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      ENCODING
    );

    expect(file.chunks).toHaveLength(1);
    expect(file.chunks[0]).toMatchObject({ cx: 1, cz: 0 });
    const [line] = file.chunks[0].lines;
    expect(line).toMatchObject({ kind: KIND.hedge, height: 1.6 });

    points.forEach(([pe, pn, h], i) => {
      expect(line.points[i * 3]).toBeCloseTo(pe - ORIGIN[0], 2);
      expect(line.points[i * 3 + 1]).toBeCloseTo(h, 1);
      expect(line.points[i * 3 + 2]).toBeCloseTo(-(pn - ORIGIN[1]), 2);
    });
  });
});

describe("the chunks' geometry", () => {
  const line = (kind: Kind, height: number) => ({
    kind,
    height,
    points: new Float32Array([0, 10, 0, 4, 10, 0, 8, 12, 0]),
  });

  /** A deck, pool or trampoline 6 m by 4, its ground falling 1 m along it. */
  const thing = (kind: Kind, height: number) => ({
    kind,
    height,
    points: new Float32Array([0, 11, 4, 6, 10, 4, 6, 10, 0, 0, 11, 0]),
  });

  const YARD_THINGS = [KIND.deck, KIND.pool, KIND.tub, KIND.trampoline];

  /** Each vertex as it's drawn close up, on ground scaled by `scale`. */
  function drawn(kind: Kind, height: number, scale: number) {
    const chunk = { cx: 0, cz: 0, lines: [thing(kind, height)] };
    const geometry = createChunkGeometry(chunk, scale)!;
    const position = geometry.getAttribute("position");
    const lift = geometry.getAttribute("lift");
    const normal = geometry.getAttribute("normal");
    const tone = geometry.getAttribute("tone");

    return Array.from({ length: position.count }, (_, i) => ({
      x: position.getX(i),
      y: position.getY(i) + lift.getX(i),
      z: position.getZ(i),
      up: normal.getY(i),
      tone: tone.getX(i),
    }));
  }

  it("keeps mixed chunks through their longest fade with separate residency and shadow limits", () => {
    const { longest } = fenceBounds(
      {
        cx: 0,
        cz: 0,
        lines: [
          line(KIND.wire, 1.1),
          line(KIND.wall, 2),
          line(KIND.chain, 1.5),
        ],
      },
      1
    );

    expect(longest).toBe(KIND.wall);
    const desktop = fenceRanges(1, 300);
    const mobile = fenceRanges(0.6, 0);
    const wall = desktop[longest!];
    expect(wall.lod.select(699.99, 0)).toBe("mesh");
    expect(wall.lod.select(700, 0)).toBe("hidden");
    expect(wall.build).toBeCloseTo(770);
    expect(wall.keep).toBe(1050);
    expect(wall.shadow).toBe(300);
    expect(desktop[KIND.wire].shadow).toBe(180);
    expect(mobile[longest!].lod.meshReach).toBe(420);
    expect(mobile[KIND.wire].lod.meshReach).toBe(108);
    expect(mobile[longest!].shadow).toBe(0);
  });

  it.each(Object.values(KIND))(
    "bounds every vertex before building kind %i",
    (kind) => {
      const lines = [kind > KIND.yard ? thing(kind, 0.8) : line(kind, 1.8)];
      const chunk = { cx: 0, cz: 0, lines };
      const { box, reach } = fenceBounds(chunk, 1.15);
      const geometry = createChunkGeometry(chunk, 1.15)!;
      geometry.computeBoundingBox();
      expect(box.containsBox(geometry.boundingBox!)).toBe(true);
      expect(reach).toBe(geometry.getAttribute("reach").getX(0));
    }
  );

  it("stands every vertex on its ground, lifted up to the fence's height", () => {
    const geometry = createChunkGeometry(
      { cx: 0, cz: 0, lines: [line(KIND.paling, 1.8)] },
      1.15
    )!;

    const position = geometry.getAttribute("position");
    const lift = geometry.getAttribute("lift");

    for (let i = 0; i < position.count; i++) {
      // The ground's on the exaggerated terrain: between the points' 10 and 12.
      expect(position.getY(i)).toBeGreaterThanOrEqual(10 * 1.15 - 1e-4);
      expect(position.getY(i)).toBeLessThanOrEqual(12 * 1.15 + 1e-4);
      expect(lift.getX(i)).toBeGreaterThanOrEqual(-0.3 - 1e-6);
      expect(lift.getX(i)).toBeLessThanOrEqual(1.8 + 1e-6);
    }

    // Two sides and a top a piece, and the two ends.
    expect(position.count).toBe((2 * 3 + 2) * 6);
  });

  it("draws a yard's fence as boards, without the ends nobody sees", () => {
    const geometry = createChunkGeometry(
      { cx: 0, cz: 0, lines: [line(KIND.yard, 1.8)] },
      1
    )!;

    // Two sides and a top for each of its two pieces.
    expect(geometry.getAttribute("position").count).toBe(2 * 3 * 6);
    const tone = geometry.getAttribute("tone");

    for (let i = 0; i < tone.count; i++) {
      expect(tone.getX(i)).toBeGreaterThan(BOARDS);
      expect(tone.getX(i)).toBeLessThan(BOARDS + 1);
    }
  });

  it.each(YARD_THINGS)("draws kind %i level over sloping ground", (kind) => {
    const height = 0.8;

    // Tops are over the highest corner, however far below the rest is.
    for (const { y, up } of drawn(kind, height, 1.15)) {
      if (up < 0.5) continue;
      expect(y).toBeGreaterThan(11 * 1.15 + height - 0.1);
      expect(y).toBeLessThan(11 * 1.15 + height + 2);
    }
  });

  it.each(YARD_THINGS)(
    "faces kind %i's triangles the way they're lit",
    (kind) => {
      const vertices = drawn(kind, 0.8, 1);
      let sided = 0;

      for (let i = 0; i < vertices.length; i += 3) {
        const [a, b, c] = vertices.slice(i, i + 3);
        const up = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);

        if (a.up > 0.5) expect(up).toBeGreaterThanOrEqual(-1e-4);
        else sided++;
      }

      expect(sided).toBeGreaterThan(0);
    }
  );

  it("lays a deck's boards along it, and fills a pool", () => {
    const deck = drawn(KIND.deck, 0.3, 1);
    expect(deck.every(({ tone }) => tone > BOARDS && tone < WATER)).toBe(true);

    const pool = drawn(KIND.pool, 0.1, 1).filter(({ tone }) => tone > WATER);
    expect(pool).toHaveLength(6);
    // Under its coping, and over the ground.
    expect(pool.every(({ y }) => y > 11 && y < 11.1)).toBe(true);
  });

  it("keeps what's in the yards apart, to stop drawing it sooner", () => {
    const [yard, wall] = [line(KIND.yard, 1.8), line(KIND.wall, 1.2)];
    const pool = thing(KIND.pool, 0.1);
    // Its net's drawn in part, like chain-link.
    const trampoline = thing(KIND.trampoline, 0.8);
    const cell = { cx: 3, cz: -2 };
    const lines = [wall, yard, pool, trampoline];
    const split = splitYards({ ...cell, lines });
    expect(split.map(isSolid)).toEqual([true, false]);

    expect(split).toEqual([
      { ...cell, lines: [yard, pool] },
      { ...cell, lines: [wall, trampoline] },
    ]);
    expect(splitYards({ ...cell, lines: [wall] })).toHaveLength(1);
    const ranges = fenceRanges(1, 300);
    expect(ranges[KIND.yard].keep).toBeLessThan(ranges[KIND.wall].keep);
  });

  it("draws post-and-wire as posts along the line, every few metres", () => {
    const geometry = createChunkGeometry(
      { cx: 0, cz: 0, lines: [line(KIND.wire, 1.1)] },
      1
    )!;

    // A post's four sides and top are five quads.
    const posts = geometry.getAttribute("position").count / 30;

    // 8 m of line: posts at 0, 3.5 and 7 m; the end's near enough the last.
    expect(posts).toBe(3);
  });

  it("sinks each kind by its own range, none past the farthest", () => {
    const geometry = createChunkGeometry(
      {
        cx: 0,
        cz: 0,
        lines: [line(KIND.wall, 1.2), line(KIND.wire, 1.1)],
      },
      1
    )!;

    const reach = geometry.getAttribute("reach");
    const reaches = new Set<number>();

    for (let i = 0; i < reach.count; i++) reaches.add(reach.getX(i));

    expect(reaches.size).toBe(2);
    expect(Math.max(...reaches)).toBe(MAX_REACH);
  });

  it("marks chain-link's mesh, and only that, to be drawn in part", () => {
    const geometry = createChunkGeometry(
      { cx: 0, cz: 0, lines: [line(KIND.chain, 1.8)] },
      1
    )!;

    const tone = geometry.getAttribute("tone");
    let mesh = 0;
    let solid = 0;

    for (let i = 0; i < tone.count; i++) {
      if (tone.getX(i) < 0) mesh++;
      else solid++;
    }

    expect(mesh).toBeGreaterThan(0);
    expect(solid).toBeGreaterThan(0);
  });

  it("is nothing for a chunk with no lines", () => {
    expect(createChunkGeometry({ cx: 0, cz: 0, lines: [] }, 1)).toBeNull();
  });
});

describe("the published tiles", () => {
  it("are all listed, each one's chunks inside it", async () => {
    const manifest: FencesManifest = JSON.parse(
      await readFile("public/details/fences.json", "utf8")
    );

    expect(manifest.tiles.length).toBeGreaterThan(100);
    const per = manifest.tile / manifest.chunk;

    for (const [tx, tz] of manifest.tiles.slice(0, 20)) {
      const bytes = await readFile(`public/details/fences/${tx}_${tz}.bin`);

      const file = parseFences(
        bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ),
        ENCODING
      );

      for (const { cx, cz, lines } of file.chunks) {
        expect(Math.floor(cx / per)).toBe(tx);
        expect(Math.floor(cz / per)).toBe(tz);
        expect(lines.length).toBeGreaterThan(0);
      }
    }
  });
});
