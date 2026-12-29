import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { widthOf } from "../civic/letters";
import { finished, FlatLetters, Spot } from "./forms";
import type { Monument } from "./types";

// The Truby King Mausoleum in Melrose, of the late 1930s: a slab of granite at the
// head of a small paved court, with bronze railings on both sides of it.
//
// The slab, the walls, the railings and the steps are from Heritage New
// Zealand's photos, and one on the Wellington Gardens page. The court's plan is
// from the council's aerial photo of 2025, where trees hide the steps: how
// many there are, how far they go down and their brick walls under the trees
// are guessed. Of what's cut in the stone, only his name and the dates are
// here.
//
// x is east and z is south, the way the slab faces.

const GRANITE = 0x9a9a9a;
const POLISHED = 0x8c8c8c;
const COPING = 0xa6a6a6;
const JOINT = 0x747474;
const FLAGS = 0x868686;
const BRICK = 0x646464;
const TREAD = 0x787878;
const RAIL = 0x7e7e7e;
const BRONZE = 0x4a4a4a;
const CUT = 0x606060;

/** The court is this far over the drawn ground at the site, to clear it. */
const COURT = 0.55;

/** Its sides, and its head and foot. */
const [WEST, EAST, HEAD, FOOT] = [-1.6, 1.5, -1.42, 1.85];
const MIDDLE = (WEST + EAST) / 2;

function slab(s: Spot, b: ModelBuilder) {
  const [half, high, deep] = [1.45, 1.62, 0.24];
  s.use(GRANITE).stack([
    [-2, half + 0.06, deep + 0.06],
    [0.2, half + 0.06, deep + 0.06],
    [0.24, half, deep],
    [high - 0.08, half, deep],
    [high, half - 0.05, deep - 0.05],
  ]);

  // Its ends are fluted, and a panel is let in between them.
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = side * (1.12 + i * 0.1);
      s.use(JOINT).block(
        [x - 0.012, 0.24, deep - 0.02],
        [x + 0.012, high - 0.12, deep + 0.004]
      );
    }

  s.use(JOINT).block(
    [-1.02, high - 0.15, 0],
    [1.02, high - 0.13, deep + 0.004]
  );
  s.use(JOINT).block([-1.02, 0.24, 0], [-1, high - 0.15, deep + 0.004]);
  s.block([1, 0.24, 0], [1.02, high - 0.15, deep + 0.004]);
  s.use(POLISHED).block([-0.98, 0.32, 0], [0.98, 0.92, deep + 0.006]);

  // His portrait, in an eight-sided bronze.
  const face = (r: number, z: number): Vec[] =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;

      return [Math.sin(angle) * r, 1.2 + Math.cos(angle) * r * 1.1, z];
    });

  s.use(BRONZE).loft([
    face(0.21, deep),
    face(0.21, deep + 0.035),
    face(0.18, deep + 0.045),
  ]);
  s.use(0x5e5e5e).ball([-0.02, 1.21, deep + 0.03], [0.09, 0.13, 0.05], 9, 5);
  s.ball([-0.01, 1.08, deep + 0.02], [0.12, 0.07, 0.04], 8, 4);

  const cut = new Spot(new FlatLetters(b), { at: s.at([0, 0, 0]) });
  b.use(CUT);

  for (const [text, size, y, x] of [
    ["1858", 0.05, 0.96, -0.42],
    ["1938", 0.05, 0.96, 0.42],
    ["F. TRUBY KING", 0.075, 0.8, 0],
  ] as const)
    cut.letters(text, [x - (widthOf(text) * size) / 2, y, deep + 0.008], {
      size,
      depth: 0.002,
    });
  b.use(JOINT);

  for (let i = 0; i < 5; i++) {
    const wide = [0.62, 0.66, 0.4, 0.64, 0.5][i];
    s.block(
      [-wide, 0.7 - i * 0.075, deep],
      [wide, 0.715 - i * 0.075, deep + 0.009]
    );
  }

  // The step under it, and a block at each end for flowers.
  s.use(GRANITE).block([-1.05, -1, deep], [1.05, 0.13, deep + 0.36]);

  for (const side of [-1, 1]) {
    const x = side * 1.3;
    s.use(GRANITE).block([x - 0.26, -1, 0.1], [x + 0.26, 0.42, deep + 0.42]);
    s.use(BRONZE).block([x - 0.2, 0.42, deep], [x + 0.2, 0.6, deep + 0.36]);
    s.use(0x545454).ball([x, 0.68, deep + 0.17], [0.17, 0.2, 0.15], 6, 4);
  }
}

/** One side's low wall and its railing, along z from the head of the court. */
function rail(s: Spot, x: number, out: number) {
  const [from, to] = [HEAD - 0.1, FOOT];
  const top = 0.44;
  s.use(GRANITE).block(
    [Math.min(x, x + out * 0.34), -2.6, from],
    [Math.max(x, x + out * 0.34), top - 0.03, to]
  );
  s.use(COPING).block(
    [Math.min(x, x + out * 0.36), top - 0.03, from],
    [Math.max(x, x + out * 0.36), top, to + 0.02]
  );
  const mid = x + out * 0.17;
  const high = top + 0.76;
  s.use(RAIL).block(
    [mid - 0.045, high - 0.05, from + 0.05],
    [mid + 0.045, high, to]
  );

  const post = (z: number, y0: number, y1: number) =>
    s.block([mid - 0.014, y0, z - 0.014], [mid + 0.014, y1, z + 0.014]);

  const tie = (y: number, z0: number, z1: number) =>
    s.block([mid - 0.014, y - 0.012, z0], [mid + 0.014, y + 0.012, z1]);

  /** A bowl hung from the rail, as deep as it's half wide. */
  const bowl = (z: number, r: number) =>
    s.wire(
      Array.from({ length: 7 }, (_, i): Vec => {
        const angle = (i / 6) * Math.PI;

        return [
          mid,
          high - 0.05 - Math.sin(angle) * r,
          z - Math.cos(angle) * r,
        ];
      }),
      0.016
    );

  const centre = (from + to) / 2 + 0.03;

  for (const side of [-1, 1]) {
    const at = (d: number) => centre + side * d;

    const span = (a: number, c: number, y: number) =>
      tie(y, Math.min(at(a), at(c)), Math.max(at(a), at(c)));

    for (const d of [0.52, 0.72, 1.24, 1.44]) post(at(d), top, high - 0.05);

    for (const d of [0.62, 1.34]) post(at(d), top + 0.18, high - 0.24);

    for (const d of [0.52, 1.24])
      for (const y of [top + 0.18, high - 0.24]) span(d, d + 0.2, y);
    bowl(at(0.98), 0.17);

    for (const d of [0.86, 1.1]) post(at(d), top, top + 0.42);
    span(0.72, 0.86, top + 0.16);
    span(1.1, 1.24, top + 0.16);
    span(0.86, 1.1, top + 0.42);
    span(0.28, 0.52, high - 0.26);
    span(0.28, 0.52, top + 0.24);
  }

  // The mother and child, in a ring.
  const ring = (r: number): Vec[] =>
    Array.from({ length: 19 }, (_, i): Vec => {
      const angle = (i / 18) * Math.PI * 2;

      return [
        mid,
        (top + high) / 2 - 0.02 + Math.cos(angle) * r,
        centre + Math.sin(angle) * r,
      ];
    });

  s.use(BRONZE).loft(
    [0, 1].map((k) => ring(k ? 0.35 : 0.265)),
    { caps: false }
  );
  s.wire(ring(0.345), 0.02);
  s.wire(ring(0.27), 0.014);
  const y = (top + high) / 2;
  s.ball([mid, y + 0.1, centre - 0.02], [0.022, 0.08, 0.07], 8, 5);
  s.limb(
    [
      [mid, y - 0.23, centre + 0.02, 0.022, 0.17],
      [mid, y - 0.1, centre + 0.03, 0.022, 0.16],
      [mid, y + 0.04, centre + 0.02, 0.02, 0.05],
    ],
    { sides: 7, side: [1, 0, 0], round: false }
  );
  s.ball([mid, y - 0.08, centre - 0.13], [0.024, 0.055, 0.05], 7, 4);
}

/** Down through the trees, between brick walls. */
function steps(s: Spot) {
  const [count, rise, run, half] = [20, 0.2, 0.3, 0.95];

  for (let i = 0; i < count; i++) {
    const [y, z] = [-(i + 1) * rise, FOOT + 0.24 + i * run];
    s.use(BRICK).block(
      [MIDDLE - half, y - 1.4, z],
      [MIDDLE + half, y - 0.05, z + run]
    );
    s.use(TREAD).block(
      [MIDDLE - half, y - 0.05, z - 0.02],
      [MIDDLE + half, y, z + run]
    );
  }

  // The edge of the court over the top step.
  s.use(TREAD).block([WEST - 0.34, -2.6, FOOT], [EAST + 0.34, 0, FOOT + 0.24]);

  const long = count * run;
  const last = count * rise;

  for (const side of [-1, 1]) {
    const [x, y] = [MIDDLE + side * half, 0.24];
    const z = FOOT + 0.24;
    s.use(BRICK).slab(
      [
        [x, y, z],
        [x, y - last, z + long],
        [x, y - last - 2.2, z + long],
        [x, -2.6, z],
      ],
      [side * 0.24, 0, 0]
    );
    s.use(0x707070).slab(
      [
        [x - side * 0.02, y, z],
        [x - side * 0.02, y - last, z + long],
        [x - side * 0.02, y - last + 0.06, z + long],
        [x - side * 0.02, y + 0.06, z],
      ],
      [side * 0.28, 0, 0]
    );
  }
}

export const trubyKingMausoleum: Monument = {
  id: "trubyKingMausoleum",
  name: "Truby King Mausoleum",
  site: [1749729, 5424156, 123.19],
  // The council's own lump of it.
  gone: [
    {
      outline: [
        [-3.2, -3.1],
        [2.6, -3.1],
        [2.6, 3.3],
        [-3.2, 3.3],
      ],
      high: 4.3,
    },
  ],
  clear: 2.4,
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b, { at: [0, COURT, 0] });
    slab(new Spot(b, { at: [MIDDLE, COURT, HEAD - 0.24] }), b);

    // Four flags across and four along, with dark joints.
    s.use(JOINT).block([WEST, -2.6, HEAD - 0.1], [EAST, -0.012, FOOT]);
    s.use(FLAGS);
    const [wide, deep] = [(EAST - WEST) / 4, (FOOT - HEAD - 0.1) / 4];

    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const [x, z] = [WEST + i * wide, HEAD + 0.1 + j * deep];
        s.use(FLAGS + ((i * 3 + j * 5) % 3) * 0x040404).block(
          [x + 0.012, -0.05, z + 0.012],
          [x + wide - 0.012, 0, z + deep - 0.012]
        );
      }

    rail(s, WEST, -1);
    rail(s, EAST, 1);
    steps(s);

    return finished(b, undefined, 30);
  },
};
