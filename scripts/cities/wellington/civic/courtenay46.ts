import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { awning, clearOf, flank, skyline, SUNK } from "./courtenayParts";
import { sashes, shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 46 Courtenay Place, a narrow white shop front of the early 1930s in the
// Spanish manner: two windows with a fluted shell over each, ringed by three
// ribs, and a parapet with round tiles along the two dips in its top.
//
// It's off Alixun's street photos (Panoramax, 2025), measured on them square
// on, with its heights off the council's textured survey of 2022. The
// council's block and its verandah's slab are behind it.
//
// Guessed: the shops, which are in the shade.

const WALL = 0x989898;
const RAISED = 0xa4a4a4;
const SHADE = 0x6e6e6e;
const TILE = 0x8a8a8a;
const FRAME = 0x565656;

const WIDE = 7.8;

const WINDOWS: readonly Opening[] = [
  { u: [0.95, 3], y: [5.4, 7.05] },
  { u: [4.45, 6.5], y: [5.4, 7.05] },
];

/** Where the wall's top dips, with tiles on it. */
const DIPS: readonly Span[] = [
  [0.4, 3.05],
  [3.85, 6.5],
];

const HEAD = 9.8;
const DIP = 9.56;

/** Along half a circle from left to right. */
const arc = ([u, y]: Span, radius: number, steps: number): Span[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = Math.PI * (1 - i / steps);

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** A shell over a window: flutes out from its hinge, and a scalloped edge. */
function shell(front: Elevation, middle: Span, radius: number) {
  const { b } = front;
  b.use(SHADE);
  sheet(front, arc(middle, radius, 14), 0.006);

  const flutes = 11;

  const at = (i: number) => {
    const angle = Math.PI * (1 - i / (flutes * 2));
    const ridge = i % 2 === 1;
    const reach = radius * (ridge ? 0.97 : 0.86);

    return [
      middle[0] + Math.cos(angle) * reach,
      middle[1] + Math.sin(angle) * reach,
      ridge ? 0.09 : 0.03,
    ] as const;
  };

  b.use(RAISED);

  for (let i = 1; i <= flutes * 2; i++)
    front.face([[middle[0], middle[1], 0.05], at(i - 1), at(i)], [0, 0, 1]);

  front.disc(middle[0], middle[1] + 0.05, 0.12, 0.12, { sides: 8, back: 0 });
}

function window(front: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = front;
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const half = (r - l) / 2;
  const middle: Span = [l + half, top];

  // Two casements and a fixed light between them.
  sashes(front, glass, hole, {
    v: SUNK,
    paint: FRAME,
    meet: 0,
    across: 3,
    lit: 0.7,
    frame: 0.06,
  });
  b.use(FRAME);
  patch(front, hole.u, around(sill + (top - sill) * 0.68, 0.025), SUNK + 0.03);

  shell(front, middle, half);
  b.use(RAISED);
  front.block([l, r], [top, top + 0.05], 0.05);

  // The three ribs, up from a string under the sill and round over the shell.
  for (const [k, out] of [0.08, 0.13, 0.18].entries()) {
    const near = half + k * 0.135;
    b.use(k === 1 ? WALL : RAISED);
    front.band(arc(middle, near, 12), 0.105, out);

    for (const side of [-1, 1])
      front.block(
        around(middle[0] + side * (near + 0.0525), 0.0525),
        [4.92, top],
        out,
        0,
        "upright"
      );
  }

  b.use(RAISED);
  front.block([l - 0.02, r + 0.02], [sill - 0.09, sill], 0.07);
  front.block([l - 0.42, r + 0.42], [4.84, 4.93], 0.2);
}

function top(front: Elevation) {
  const { b } = front;
  b.use(WALL);
  skyline(
    front,
    [
      [0, HEAD],
      [DIPS[0][0], HEAD],
      [DIPS[0][0], DIP],
      [DIPS[0][1], DIP],
      [DIPS[0][1], HEAD],
      [DIPS[1][0], HEAD],
      [DIPS[1][0], DIP],
      [DIPS[1][1], DIP],
      [DIPS[1][1], HEAD + 0.05],
      [WIDE, HEAD + 0.05],
    ],
    8.9,
    0,
    -0.42
  );

  for (const [l, r] of DIPS) {
    const every = (r - l) / 6;

    for (let i = 0; i < 6; i++) {
      const middle: Span = [l + every * (i + 0.5), DIP - 0.07];
      b.use(TILE);
      front.band(arc(middle, every * 0.36, 6), 0.055, 0.16, -0.46);
      b.use(0x424242);
      sheet(front, arc(middle, every * 0.37, 6), 0.02);
    }
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  shops(
    front,
    glass,
    [
      { span: [0.4, 3.45], door: [2.3, 3.3], over: 2, seed: 46 },
      { span: [3.95, 7.4], door: [4.1, 5.1], over: 3, seed: 51 },
    ],
    { foot: () => -0.05, top: 3.2, tone: 0x5a5a5a, frame: 0x484848 }
  );

  const out = 3.6;
  awning(front, [0, WIDE + 0.05], {
    slab: [3.92, 4.3],
    board: [3.8, 4.3],
    out,
    tone: 0x8c8c8c,
    lamps: [1.8, 5.8],
    stays: [
      [3.35, 5.35],
      [7.15, 5.5],
    ],
    stay: 0x4a4a4a,
  });
  b.use(0x626262);
  front.block([4.75, WIDE + 0.04], [3.76, 4.36], out + 0.1, out + 0.04);
}

export const courtenay46: Civic = {
  id: "courtenay-46",
  name: "46 Courtenay Place",
  osm: 293131766,
  site: [1749185.3, 5427138.1, 2.6],
  // The front wall, with the eaves of the roof behind it.
  gone: [
    {
      outline: [
        [-6.64, 5.84],
        [0.96, 8.74],
        [0.5, 9.64],
        [-6.84, 6.84],
      ],
      high: 9.7,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [-6.5, 6], [0.8, 8.8]);
    b.use(WALL);
    front.skin([0, WIDE], [3.4, 9], 0, [...WINDOWS], SUNK);

    for (const hole of WINDOWS) window(front, glass, hole);

    // Small dark lights over the verandah.
    b.use(0x404040);

    for (const u of [
      [0.85, 3.25],
      [3.7, 6.1],
    ] satisfies Span[])
      patch(front, u, [4.28, 4.6], 0.012);

    top(front);
    street(front, glass);
    b.use(WALL);
    flank(front, 0, -1, [-0.5, HEAD], 0);
    flank(front, WIDE, 1, [-0.5, HEAD + 0.05], 0);

    return { solid: b.build(), glass: glass.build() };
  },
};
