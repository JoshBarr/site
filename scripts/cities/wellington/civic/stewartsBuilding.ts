import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  awning,
  clearOf,
  flank,
  girdled,
  lidded,
  skyline,
  splayed,
} from "./courtenayParts";
import { course, shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { widthOf } from "./letters";
import { around, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { bayed, wire } from "./teAroParts";
import type { Civic } from "./types";

// Stewart's Building, 43 Courtenay Place (1919): a narrow front with one big
// bay window under a flat arch, its name in raised letters round the arch, and
// a fluted ledge over that. A bar's balcony is on the verandah in front.
//
// It's off Alixun's street photos (Panoramax, 2025), measured on them square
// on, and the council's textured survey of 2022, which its heights are off. The
// council's block and its verandah's slab are behind it, but not its front
// wall, which goes up past the parapet that's there.
//
// Guessed: the shopfront, which is in shade, and how far the bay comes out.

const WALL = 0x787878;
const RAISED = 0x868686;
const LETTERS = 0x969696;
const SHADE = 0x5c5c5c;
const WHITE = 0xb4b4b4;
const IRON = 0x424242;
const BOARD = 0x4a4a4a;

const WIDE = 5.88;
const MIDDLE = 2.95;

/** The recess under the arch. */
const RECESS: Opening = { u: [0.68, 5.22], y: [2.98, 6.12], rise: 0.46 };
const FLOOR = 2.98;

/** How high the arch is over the wall at `u`. */
function archAt(u: number) {
  const half = (RECESS.u[1] - RECESS.u[0]) / 2;
  const radius = (half ** 2 + 0.46 ** 2) / (2 * 0.46);

  return (
    6.12 - radius + Math.sqrt(Math.max(0, radius ** 2 - (u - MIDDLE) ** 2))
  );
}

/** A letter at a time, up and over with the arch. */
function named(front: Elevation) {
  const text = "STEWART'S BUILDING";
  const wide = 4.5;
  const size = wide / widthOf(text);
  const { b } = front;

  [...text].forEach((letter, i) => {
    if (letter === " ") return;

    const from = widthOf(text.slice(0, i)) * size;
    const to = widthOf(text.slice(0, i + 1)) * size;
    const u = MIDDLE + (from + to - wide) / 2;
    const y = archAt(u) + 0.12 + 0.03 * Math.abs(u - MIDDLE);
    // Drawn a little apart from its own shadow.
    b.use(SHADE);
    front.letters(letter, [u + 0.02, y - 0.02, 0.012], 0.36, {
      depth: 0.006,
      weight: 0.24,
      flat: true,
    });
    b.use(LETTERS);
    front.letters(letter, [u, y, 0.03], 0.36, {
      depth: 0.012,
      weight: 0.16,
      flat: true,
    });
  });
}

function bay(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const line = splayed(front, {
    root: [0.76, 5.14],
    face: [2.28, 3.62],
    out: 0.95,
  });

  bayed(b, glass, line, [FLOOR, 5.16], {
    paint: RAISED,
    across: [2, 2, 2],
    rails: [4.62],
    half: 0.05,
    lit: 1,
    glow: 0x68,
    seed: 43,
  });

  // The white doors in the middle of it.
  b.use(WHITE);
  const face: Span = [2.28 + 0.06, 3.62 - 0.06];
  patch(front, face, [4.57, 4.68], 0.99);

  for (const u of [face[0] + 0.04, MIDDLE, face[1] - 0.04])
    patch(front, around(u, 0.04), [FLOOR, 4.57], 0.99);

  girdled(b, line, [5.14, 5.36], SHADE);
  b.use(RAISED);
  course(
    b,
    line,
    [
      [0, 5.34],
      [0.14, 5.4],
      [0.2, 5.5],
      [0.2, 5.6],
      [-0.05, 5.63],
    ],
    { caps: false }
  );
  b.use(0x8c8c8c);
  lidded(b, line, 5.61);
  // The panel in the arch over it, a little way in.
  patch(front, RECESS.u, [5.55, 6.14], -0.12);
}

function wall(front: Elevation) {
  const { b } = front;
  b.use(WALL);
  front.skin([0, WIDE], [2.45, 6.8], 0, [RECESS], -0.14);
  // What's behind the bay's glass, should any crack show it.
  b.use(SHADE);
  patch(front, RECESS.u, [2.9, 5.6], -0.13);
  b.use(RAISED);
  front.band(
    Array.from({ length: 13 }, (_, i): Span => {
      const u = RECESS.u[0] + ((RECESS.u[1] - RECESS.u[0]) * i) / 12;

      return [u, archAt(u)];
    }),
    0.07,
    0.05
  );

  for (const [l, r] of [
    [0, 0.42],
    [WIDE - 0.42, WIDE],
  ]) {
    b.use(WALL);
    front.block([l, r], [2.9, 6.78], 0.09, 0, "upright");
    b.use(RAISED);
    front.block([l, r], [6.36, 6.74], 0.17);
    b.use(SHADE);
    patch(front, around((l + r) / 2, 0.12), [6.44, 6.66], 0.176);
  }

  // The fluted ledge, its ends blocked out.
  b.use(RAISED);
  front.moulding(
    [0, WIDE],
    [
      [0, 6.66],
      [0.12, 6.74],
      [0.2, 6.8],
      [0.2, 7.04],
      [0.28, 7.07],
      [0.28, 7.14],
      [0, 7.16],
    ]
  );
  b.use(SHADE);
  front.row([0.36, WIDE - 0.36], [6.83, 7.02], 0.206, 0.125, 0.05);
  b.use(RAISED);
  front.block([0, 0.3], [6.76, 7.14], 0.34);
  front.block([WIDE - 0.3, WIDE], [6.76, 7.14], 0.34);

  b.use(WALL);
  skyline(
    front,
    [
      [0, 7.56],
      [WIDE, 7.56],
    ],
    7.1,
    0,
    -0.3
  );
  b.use(RAISED);
  front.block([0, WIDE], [7.54, 7.62], 0.05, -0.34);

  // The end of the roof behind it, which falls to the east.
  b.use(SHADE);
  front.face(
    [
      [0, 6.6, -0.42],
      [WIDE, 6.6, -0.42],
      [WIDE, 8.32, -0.42],
      [0.9, 7.6, -0.42],
      [0, 7.2, -0.42],
    ],
    [0, 0, 1]
  );
}

/** The bar's balcony: iron rails round the top of the verandah. */
function balcony(front: Elevation) {
  const { b } = front;
  const [l, r] = [0.45, 5.5];
  const out = 2.9;
  b.use(IRON);

  for (const y of [3.25, 3.55, 3.85, 4.12]) {
    front.block([l, r], around(y, 0.025), out + 0.025, out - 0.025);

    for (const u of [l, r])
      wire(b, front.at([u, y, 0.1]), front.at([u, y, out]), 0.028);
  }

  for (let i = 0; i <= 4; i++)
    front.block(
      around(l + ((r - l) * i) / 4, 0.03),
      [2.95, 4.14],
      out + 0.04,
      out - 0.02
    );

  for (const u of [l, r])
    front.block(
      around(u, 0.03),
      [2.95, 4.14],
      out * 0.5 + 0.03,
      out * 0.5 - 0.03
    );

  // Two tables on it.
  for (const u of [1.5, 4.4]) {
    b.use(0x565656);
    front.block(around(u, 0.4), [3.66, 3.71], 2.2, 1.5);
    front.block(around(u, 0.04), [2.96, 3.66], 1.89, 1.81);
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  shops(
    front,
    glass,
    [
      { span: [0.45, 1.75], door: [0.6, 1.6], over: 1, seed: 12 },
      { span: [2.05, 5.4], door: [4.1, 5.2], over: 3, seed: 19 },
    ],
    {
      foot: () => -1.15,
      top: 1.95,
      tone: 0x4e4e4e,
      frame: IRON,
      riser: 0.5,
      transom: 0.55,
      back: -0.14,
    }
  );
  const out = 3.5;
  awning(front, [0.3, 6.6], {
    slab: [2.17, 2.97],
    board: [2.1, 2.97],
    out,
    tone: BOARD,
    lamps: [1.6, 4.4],
    stays: [
      [0.2, 5.5],
      [WIDE - 0.2, 5.5],
    ],
    stay: 0x6a6a6a,
  });
}

export const stewartsBuilding: Civic = {
  id: "stewarts-building",
  name: "Stewart’s Building",
  osm: 647584793,
  site: [1749166.7, 5427092, 3.7],
  gone: [
    {
      outline: [
        [9.72, -13.05],
        [4.1, -15.5],
        [4.0, -15.9],
        [4.5, -15.88],
        [9.86, -13.45],
      ],
      high: 9,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [9.62, -13.23], [4.24, -15.63], 0.06);
    wall(front);
    named(front);
    bay(front, glass);
    balcony(front);
    street(front, glass);
    b.use(WALL);
    flank(front, 0, -1, [-1.3, 7.5], 0, -0.4);
    flank(front, WIDE, 1, [-1.3, 7.5], 0, -0.4);

    return { solid: b.build(), glass: glass.build() };
  },
};
