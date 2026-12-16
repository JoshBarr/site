import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  classify,
  densify,
  encodeChunks,
  inside,
  parseHeight,
  runs,
} from "../../scripts/details/build_fences.mjs";
import {
  KIND,
  type Kind,
  parseFences,
  type FencesManifest,
} from "../../src/components/scene/fences/file";
import {
  createChunkGeometry,
  fenceBounds,
  fenceRanges,
  MAX_REACH,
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
      const chunk = { cx: 0, cz: 0, lines: [line(kind, 1.8)] };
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
