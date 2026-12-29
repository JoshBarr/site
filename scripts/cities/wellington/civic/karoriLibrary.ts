import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  block,
  face,
  lettersOn,
  on,
  panesOn,
  share,
  upright,
  wallFrom,
} from "./faces";
import { widthOf } from "./letters";
import { flat } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Karori Library, Te Māhanga: a white box of tall panels with slots of window
// between them, over a glass ground floor on Karori Road, and a deep white
// frame round the glass end by the doors.
//
// The outline and heights are the council's 2022 model's. The panels and their
// windows are measured off the council's photo of the street side, and matched
// to photos on Wikimedia Commons (2020). The frame, the panel with the name and
// the glass over the doors are off one there from 2025.
//
// The council's model fills the porch under the frame upstairs, so the glass
// there is at the front of it, where it should be 2.7 m further in. The café's
// awning and railing are likenesses.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

/** Where that is, NZTM and above the sea. */
const LIBRARY = [1745508.4, 5428162.1, 159.9] as const;

const STREET = wallFrom([4.87, -12.61], [-22.29, -2.93]);
const END = wallFrom([8.52, -2.47], [4.87, -12.61]);

/** Downstairs, in under the end. */
const PORCH = wallFrom([6.04, -1.07], [2.23, -11.67]);
const CAFE = wallFrom([13.88, -4.48], [8.52, -2.47]);

/** The café roof's edge, set back from its front. */
const TERRACE = wallFrom([14.52, -2.67], [6.65, 0.19]);

/** Its feet, where the white begins, the joint across it, and its top. */
const GROUND = -0.75;
const WHITE_FOOT = 2.86;
const JOINT = 5.75;
const TOP = 8.3;

/** The panels, and which have a window by them, at their left or right. */
const PANELS = 24;
const WINDOW = 0.4;
const UPPER_LEFT = new Set([5, 6, 8, 20]);
const UPPER_RIGHT = new Set([11, 12, 13, 14]);
const LOWER_RIGHT = new Set([3, 6, 7, 8, 10, 11, 13, 14, 15, 17, 18, 21, 22]);

// Greys.
const WHITE = 0xececec;
const SHADE = 0x8c8c8c;
const SOFFIT = 0xb4b4b4;
const FRAME = 0xc4c4c4;
const STEEL = 0x8e8e8e;
const SIGN = 0x767676;
const LETTERS = 0xf4f4f4;
const SILL = 0xa8a8a8;

function street(b: ModelBuilder, glass: PaneBuilder) {
  const pitch = STREET.length / PANELS;
  const gap = 0.03;

  // What shows between the panels.
  b.use(SHADE);
  face(b, STREET, [0, STREET.length], [WHITE_FOOT, TOP - 0.02], 0.025);

  for (let i = 0; i < PANELS; i++)
    for (const [low, high, left, right] of [
      [JOINT + 0.02, TOP, UPPER_LEFT.has(i), UPPER_RIGHT.has(i)],
      [WHITE_FOOT, JOINT - 0.02, false, LOWER_RIGHT.has(i)],
    ] as const) {
      const from = i * pitch + (left ? WINDOW : 0) + gap;
      const to = (i + 1) * pitch - (right ? WINDOW : 0) - gap;
      b.use(WHITE);
      block(b, STREET, [from, to], [low, high], [0.02, 0.18]);

      if (left || right) {
        const at = left ? i * pitch : (i + 1) * pitch - WINDOW;
        const ends = [at + gap, at + WINDOW - gap];
        // Its sill and head are in the panels' line.
        b.use(FRAME);
        face(b, STREET, [ends[0], ends[1]], [low, low + 0.2], 0.12);
        panesOn(b, glass, STREET, ends, [low + 0.2, high - 0.12], {
          glow: 0x909090,
          bay: i * 2,
        });
      }
    }

  // Downstairs the glass goes from the footpath up behind four blades.
  const [start, end] = [2.85, STREET.length - 0.1];
  const bays = share(start, end, 22);
  panesOn(b, glass, STREET, bays, [-0.38, 0.32], { bay: 60 });
  panesOn(b, glass, STREET, bays, [1.8, WHITE_FOOT], { bay: 90 });
  b.use(SILL);
  block(b, STREET, [start, end], [GROUND, -0.38], [0.01, 0.12]);
  b.use(FRAME);

  for (const t of bays)
    face(b, STREET, [t - 0.035, t + 0.035], [-0.38, WHITE_FOOT], 0.1);

  for (const y of [1.88, 2.13, 2.38, 2.63])
    block(b, STREET, [start, end], [y, y + 0.05], [0.12, 0.42]);
}

/** The white frame that stands out round the glass end, and its soffit. */
function frame(b: ModelBuilder, glass: PaneBuilder) {
  const { length } = END;
  const far = 0.6;
  // The glass goes on to it, past what the photos were read as.
  panesOn(b, glass, END, [0.28, 1.3], [2.86, 7.5], { bay: 170 });
  panesOn(b, glass, END, [9.75, length - 0.38], [2.86, 7.8], { bay: 180 });
  b.use(WHITE);
  // The street's wall runs on past the end.
  block(b, END, [length - 0.4, length + 0.18], [2.84, TOP], [0.01, far]);
  // The roof's edge, falling a little to the south.
  const fall = (t: number) => TOP - 0.3 * (1 - t / length);

  b.loft(
    [-0.5, length].map((t): Vec[] => [
      upright(on(END, t, 0.01), fall(t) + 0.02),
      upright(on(END, t, far), fall(t) + 0.02),
      upright(on(END, t, far), fall(t) - 0.42),
      upright(on(END, t, 0.01), fall(t) - 0.5),
    ])
  );
  // And the pier at its other end, up from the café's roof.
  block(b, END, [-0.5, 0.3], [2.84, fall(0) - 0.3], [0.01, far]);
  b.use(SOFFIT);
  flat(
    b,
    [
      on(END, 0, 0.02),
      on(END, length, 0.02),
      on(PORCH, PORCH.length, 0.02),
      on(PORCH, 0, 0.02),
    ],
    2.83,
    false
  );
}

/** The name, on a panel from the ground to near the roof, reading downwards. */
function name(b: ModelBuilder) {
  // It's all one, but the model's glass upstairs is further out.
  b.use(SIGN, 0x1c1c1c);
  block(b, END, [1.29, 3.37], [2.7, 6.12], [0.02, 0.2]);
  block(b, PORCH, [1.77, 3.85], [GROUND, 2.84], [0.02, 0.2]);

  const lines = [
    { text: "Te Māhanga", left: 2.52, weight: 0.21 },
    { text: "Karori Library", left: 1.98, weight: 0.13 },
  ];

  const size = 2.5 / widthOf("Karori Library");

  b.use(LETTERS, 0x909090);

  for (const { text, left, weight } of lines)
    lettersOn(
      b,
      END,
      text,
      { left, y: 5.9, off: 0.23 },
      { size: weight > 0.2 ? size * 1.12 : size, weight, turn: -90 }
    );
}

function porch(b: ModelBuilder, glass: PaneBuilder) {
  const bays = [3.85, 5, 6.17, 7.32, 8.49, 9.64, PORCH.length - 0.05];
  panesOn(b, glass, PORCH, bays, [1.02, 2.82], { bay: 130, glow: 0x808080 });
  panesOn(b, glass, PORCH, [0.1, 1.77], [-0.6, 2.82], { bay: 140 });
  panesOn(b, glass, PORCH, bays, [-0.62, -0.38], { bay: 150 });
  b.use(FRAME);

  for (const t of bays)
    face(b, PORCH, [t - 0.03, t + 0.03], [-0.62, 2.82], 0.09);
  face(b, PORCH, [3.85, PORCH.length], [2.5, 2.58], 0.1);
}

/** The café beside it: glass under an awning, and a railing round its roof. */
function cafe(b: ModelBuilder, glass: PaneBuilder) {
  const bays = share(0.15, CAFE.length - 0.1, 5);
  panesOn(b, glass, CAFE, bays, [-0.6, 1.62], { bay: 160, glow: 0x808080 });
  b.use(WHITE);
  face(b, TERRACE, [0, TERRACE.length], [3.12, 4.08], 0.03);
  b.use(FRAME);

  for (const t of bays) face(b, CAFE, [t - 0.03, t + 0.03], [-0.6, 3], 0.09);
  b.use(0x6a6a6a);
  block(b, CAFE, [-0.1, CAFE.length], [2.98, 3.06], [0.03, 1.3]);

  b.use(STEEL);
  const long = TERRACE.length;
  const [low, high] = [4.2, 5.1];

  for (const y of [low, high])
    face(b, TERRACE, [0, long], [y, y + 0.05], -0.05);

  for (let i = 0; i <= 52; i++) {
    const t = 0.03 + ((long - 0.06) * i) / 52;
    const wide = i % 13 ? 0.008 : 0.025;
    face(b, TERRACE, [t - wide, t + wide], [i % 13 ? low : 4.05, high], -0.05);
  }

  // Round its end too.
  const [p, q] = [on(TERRACE, 0, -0.05), [16.1, 1.75] as const];
  board(b, p, q, [high, high + 0.05], 0.04);
}

export const karoriLibrary: Civic = {
  id: "karori-library",
  name: "Karori Library",
  osm: 641761405,
  site: LIBRARY,
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();
    street(solid, glass);
    frame(solid, glass);
    name(solid);
    porch(solid, glass);
    cafe(solid, glass);

    return { solid: solid.build(), glass: glass.build() };
  },
};
