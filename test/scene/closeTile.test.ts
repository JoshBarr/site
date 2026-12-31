import { describe, expect, it } from "vitest";
import type { BuildingData } from "../../src/components/scene/buildings/decode";
import { addFarIndex } from "../../src/components/scene/buildings/farIndex";
import { BLOCK_INDICES } from "../../src/components/scene/buildings/peaks";
import {
  CAP_ROWS,
  TOWER_ROWS,
  TRIM_ROWS,
} from "../../src/components/scene/buildings/seed";
import { trimLast } from "../../src/components/scene/buildings/trimLast";
import {
  DOWNPIPE,
  LEFT_CORNER,
  RIGHT_CORNER,
  wallEnds,
} from "../../src/components/scene/buildings/wallEnds";
import type { Layout } from "../../src/components/scene/buildings/windowLayout";

/** Quads, each its corners anticlockwise from outside, and its façade word. */
function meshOf(...quads: { corners: number[][]; word?: number }[]) {
  const position = new Float32Array(
    quads.flatMap(({ corners }) => corners.flat())
  );

  const extra = new Uint16Array(
    quads.flatMap(({ word = 0 }) =>
      [0, 1, 2, 3].flatMap(() => [100, 7, 200, word])
    )
  );

  const index = Uint16Array.from(
    quads.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((v) => v + 4 * i))
  );

  return { position, extra, index };
}

/** A wall from one spot to another, seen from the right of the way back. */
const wall = ([ax, az]: number[], [bx, bz]: number[], high = 3) => [
  [ax, high, az],
  [ax, 0, az],
  [bx, 0, bz],
  [bx, high, bz],
];

describe("a tile's eaves", () => {
  it("come after everything else, all still in order", () => {
    const board = wall([0, 0], [4, 0], 0.2);

    const { position, extra, index } = meshOf(
      { corners: board, word: TRIM_ROWS },
      { corners: board },
      { corners: board, word: TRIM_ROWS },
      { corners: board }
    );

    expect(trimLast(position, extra, index, 4)).toBe(12);
    const first = [...index].filter((_, i) => i % 6 === 0);
    expect(first).toEqual([4, 12, 0, 8]);
  });

  it("don't include a whole wall painted as trim", () => {
    const { position, extra, index } = meshOf(
      { corners: wall([0, 0], [4, 0], 0.2), word: TRIM_ROWS },
      { corners: wall([0, 0], [4, 0]), word: TRIM_ROWS },
      // A ceiling, seen from below.
      {
        corners: [
          [0, 3, 0],
          [4, 3, 0],
          [4, 3, 4],
          [0, 3, 4],
        ],
        word: TRIM_ROWS,
      }
    );

    expect(trimLast(position, extra, index, 4)).toBe(6);
    const first = [...index].filter((_, i) => i % 6 === 0);
    expect(first).toEqual([4, 0, 8]);
  });

  it("have rows of their own where they cap a ridge", () => {
    const slope = [
      [0, 1, 0],
      [0, 0.9, 1],
      [4, 0.9, 1],
      [4, 1, 0],
    ];

    const { position, extra, index } = meshOf(
      { corners: slope, word: TRIM_ROWS },
      { corners: wall([0, 0], [4, 0], 0.2), word: TRIM_ROWS },
      { corners: slope }
    );

    trimLast(position, extra, index, 4);
    const rows = [0, 4, 8].map((v) => extra[4 * v + 3]);
    expect(rows).toEqual([CAP_ROWS, TRIM_ROWS, 0]);
  });

  it("keep those rows where a steep hip's joins on", () => {
    // Two strips of capping that share their last and first corners: one down
    // a gentle roof, and one down a mansard's side.
    const { position, extra, index } = meshOf(
      {
        corners: [
          [0, 1, 0],
          [0, 0.9, 0.15],
          [4, 0.9, 0.15],
          [4, 1, 0],
        ],
        word: TRIM_ROWS,
      },
      {
        corners: [
          [4, 1, 0],
          [4, 0.4, 0.15],
          [8, 0.4, 0.15],
          [8, 1, 0],
        ],
        word: TRIM_ROWS,
      }
    );

    for (let i = 6; i < 12; i++) if (index[i] === 4) index[i] = 3;

    trimLast(position, extra, index, 4);
    const rows = [...new Set(index)].map((v) => extra[4 * v + 3]);
    expect(new Set(rows)).toEqual(new Set([CAP_ROWS]));
  });
});

describe("a tile's triangles for further off", () => {
  it("leave out the eaves and start on a block", async () => {
    const roof = (x: number) => ({
      corners: [
        [x, 3, 0],
        [x, 3, 4],
        [x + 4, 3, 4],
        [x + 4, 3, 0],
      ],
    });

    const roofs = [0, 4, 8, 12, 16, 20].map(roof);

    const mesh = meshOf(...roofs, {
      corners: wall([0, 4], [24, 4], 0.2),
      word: TRIM_ROWS,
    });

    // A roof's corners have its normal in place of their heights.
    const heights = mesh.extra.slice();

    for (let v = 0; v < 24; v++) mesh.extra[4 * v + 2] = 65000;

    const data: BuildingData = { ...mesh, core: 36 };

    const local = Uint16Array.from({ length: 112 }, (_, i) =>
      i % 4 === 3 ? 0 : mesh.position[3 * (i >> 2) + (i % 4)] * 100
    );

    const grown = await addFarIndex(data, local, heights);
    expect(data.near).toBe(42);
    expect(data.far).toBe(BLOCK_INDICES);
    const far = [...data.index!.subarray(data.far)];
    // Roofs side by side share corners, and have their heights again.
    expect(far.length).toBeGreaterThan(0);
    expect(far.length).toBeLessThan(36);

    for (const v of far) expect(data.extra[4 * v + 2]).toBe(200);
    expect(grown).toHaveLength((data.extra.length / 4) * 4);
    expect([...data.index!.subarray(0, 42)]).toEqual([...mesh.index]);
  });
});

describe("a wall and a roof that meet, far off", () => {
  it("share corners, each face starting from one with its own word", async () => {
    const roofWord = 1024;
    const wallWord = 1024 + 2;

    const mesh = meshOf(
      {
        corners: [
          [0, 3, 0],
          [8, 3, 0],
          [8, 5, -4],
          [0, 5, -4],
        ],
        word: roofWord,
      },
      { corners: wall([0, 0], [8, 0]), word: wallWord },
      { corners: wall([0, 4], [8, 4], 0.2), word: TRIM_ROWS }
    );

    const local = Uint16Array.from({ length: 48 }, (_, i) =>
      i % 4 === 3 ? 0 : 1000 + mesh.position[3 * (i >> 2) + (i % 4)] * 100
    );

    const data: BuildingData = { ...mesh, core: 12 };
    await addFarIndex(data, local, mesh.extra.slice());
    const far = [...data.index!.subarray(data.far)];
    expect(far).toHaveLength(12);

    // Eight corners apart, and two of them in the same places.
    expect(new Set(far).size).toBeLessThan(8);

    for (let i = 0; i < 12; i += 3) {
      const [a, b, c] = far.slice(i, i + 3);
      const z = [a, b, c].map((v) => data.position[3 * v + 2]);
      const upright = z.every((each) => each === 0);
      expect(data.extra[4 * a + 3]).toBe(upright ? wallWord : roofWord);
    }
  });
});

describe("a tower's corners, far off", () => {
  it("each still say which of its windows they're by", async () => {
    // Two storeys of one wall, whose shared edge is by a different row of
    // windows for each.
    const mesh = meshOf(
      { corners: wall([0, 0], [8, 0]), word: TOWER_ROWS },
      {
        corners: wall([0, 0], [8, 0]).map(([x, y, z]) => [x, y + 3, z]),
        word: TOWER_ROWS,
      }
    );

    for (let v = 0; v < 8; v++) mesh.extra[4 * v] = 10 * v;

    const local = Uint16Array.from({ length: 32 }, (_, i) =>
      i % 4 === 3 ? 0 : 1000 + mesh.position[3 * (i >> 2) + (i % 4)] * 100
    );

    // One more than there is to draw from afar, or it'd have no eaves to lose.
    const data: BuildingData = {
      ...mesh,
      index: Uint16Array.from([...mesh.index, 0, 1, 2]),
      core: 12,
    };

    await addFarIndex(data, local, mesh.extra.slice());
    const far = [...data.index!.subarray(data.far)];
    const said = new Set(far.map((v) => data.extra[4 * v]));
    expect(said).toEqual(new Set([0, 10, 20, 30, 40, 50, 60, 70]));
  });
});

describe("a wall's ends", () => {
  /** A square house's walls, each with one window in its middle. */
  const house = (...line: number[][]) => {
    const quads = line
      .slice(1)
      .map((to, i) => ({ corners: wall(line[i], to) }));

    const mesh = meshOf(...quads);

    const layout: Layout = {
      // Top left, top right, foot left, foot right, how many, and a spare.
      walls: Uint32Array.from(
        quads.flatMap((_, i) => [4 * i, 4 * i + 3, 4 * i + 1, 4 * i + 2, 1, 0])
      ),
      starts: Uint32Array.from(quads.keys()),
      boxes: Uint16Array.from(quads.flatMap(() => [25000, 40000, 100, 200])),
    };

    return wallEnds(layout, mesh.position, mesh.extra, mesh.index);
  };

  const corners = (found: Uint8Array) => [...found].map((f) => f & ~DOWNPIPE);
  const both = LEFT_CORNER | RIGHT_CORNER;

  it("are corners all round a house", () => {
    const square = [
      [0, 0],
      [0, 8],
      [8, 8],
      [8, 0],
      [0, 0],
    ];

    expect(corners(house(...square))).toEqual([both, both, both, both]);
  });

  it("aren't where it goes on, or turns out to the street", () => {
    // Along, then on, then out towards us, then along again.
    const line = [
      [0, 0],
      [4, 0],
      [8, 0],
      [8, 4],
      [12, 4],
    ];

    expect(corners(house(...line))).toEqual([0, 0, RIGHT_CORNER, LEFT_CORNER]);
  });
});
