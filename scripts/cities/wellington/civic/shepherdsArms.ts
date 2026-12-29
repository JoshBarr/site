import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course } from "./backbencher";
import { ruled, strip } from "./chapelParts";
import type { Elevation, Span } from "./elevation";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { sash } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Shepherds Arms Hotel, on Tinakori Road since 1870: a long front of grey
// weatherboards, a big blank oval on its parapet, and a round metal hood over
// the door.
//
// All of it is off one photo of the front, by Surreal Name Given on Wikimedia
// Commons (2024). Where things are along the wall, and how high upstairs, is
// from the council's own survey pictures, as are the last window at the right
// and the tall sign past it. The parapet's steps are the council's block's.
//
// Guessed: what the tall sign is like close up, and the cornice and the band
// going on round the west corner. The street's drawn a metre lower than it is,
// so the windows downstairs are a little lower than they should be, and the
// door has steps down to it.

const FRAME = 0xc6c6c6;
const COPING = 0x5e5e5e;
const PLASTER = 0x868686;
const DARK = 0x464646;
const BAND = 0x545454;
const FIELD = 0x5a5a5a;
const RIM = 0x505050;
const METAL = 0x787878;
const SEAM = 0x606060;
const DOOR = 0x4a4a4a;
const PANEL = 0x565656;
const LETTER = 0xd0d0d0;
const TIMBER = 0x848484;
const PAPER = 0xc8c8c8;
const IRON = 0x404040;
const STEP = 0x7c7c7c;

/** From the survey picture's own left edge to the site's middle. */
const FROM = -7.07;

const NORTH: Place = [-6.77, -10.41];
const CORNER: Place = [-20.19, 4.13];
const SOUTH: Place = [-10.11, 13.5];

const LEFT = 4 + FROM;
const RIGHT = 23.8 + FROM;
const LOW = -2.2;

/** Along the wall, and how bright its room is at night. */
const UPPER: [u: Span, glow: number][] = [
  [[6.25, 7.2], 0x18],
  [[9.23, 10.15], 0x70],
  [[12.28, 13.2], 0x70],
  [[17.7, 18.62], 0x18],
];

const LOWER: Span[] = [
  [6.1, 7.32],
  [9.12, 10.34],
  [17.65, 18.75],
  [20.6, 21.7],
];

const NAME: [word: string, u: Span][] = [
  ["THE", [4.8, 5.65]],
  ["SHEPHERDS'", [5.95, 8.6]],
  ["ARMS", [8.9, 10.08]],
  ["HOTEL", [10.4, 11.66]],
];

const over = ([l, r]: Span): Span => [l + FROM, r + FROM];

/** The middle of the oval. */
const OVAL: Span = [13.95 + FROM, 8.92];

/** The coping, up steps and curves to an oval that stands over it all. */
function parapet(b: ModelBuilder, e: Elevation) {
  // Smoother than the boards, up to under its coping.
  b.use(PLASTER);
  strip(e, [LEFT, RIGHT], [7.05, 8.05], 0.03);

  const shoulders = over([10.95, 16.75]);

  const curve: Span[] = [
    [0, 8.52],
    [0.35, 8.55],
    [0.7, 8.68],
    [1, 8.9],
    [1.3, 9.0],
    [1.7, 9.02],
  ];

  for (const side of [0, 1]) {
    const line = curve.map(([along, y]): Span => [
      side ? shoulders[1] - along : shoulders[0] + along,
      y,
    ]);

    if (side) line.reverse();

    b.use(PLASTER);
    e.face(
      [
        ...line.map(([u, y]): Vec => [u, y, 0.03]),
        [side ? line[line.length - 1][0] : OVAL[0], 8.05, 0.03],
        [side ? OVAL[0] : line[0][0], 8.05, 0.03],
      ],
      [0, 0, 1]
    );
    b.use(COPING);
    e.band(line, 0.14, 0.1, -0.4);

    const [u] = line[side ? line.length - 1 : 0];
    e.block([u - 0.1, u + 0.1], [8.02, 8.67], 0.11, -0.41);
  }

  b.use(COPING);
  e.block([LEFT - 0.06, shoulders[0]], [8.02, 8.25], 0.09, -0.4);
  e.block([shoulders[1], RIGHT + 0.09], [8.02, 8.25], 0.09, -0.4);

  const ring = (wide: number, high: number) =>
    Array.from({ length: 28 }, (_, i): Span => {
      const turn = (Math.PI * 2 * i) / 28;

      return [OVAL[0] + Math.cos(turn) * wide, OVAL[1] + Math.sin(turn) * high];
    });

  const outer = ring(1.42, 1.16);
  b.use(RIM);
  e.shape(outer, 0.2, -0.42);
  e.face(
    outer.map(([u, y]) => [u, y, -0.42]),
    [0, 0, -1]
  );
  b.use(COPING);
  e.shape(ring(1.36, 1.1), 0.23, 0.18);
  b.use(DARK);
  e.face(
    ring(1.2, 0.95).map(([u, y]) => [u, y, 0.235]),
    [0, 0, 1]
  );
  b.use(FIELD);
  e.face(
    ring(1.17, 0.92).map(([u, y]) => [u, y, 0.24]),
    [0, 0, 1]
  );
}

/** Words as far apart as they are in the photo, their letters spread to fit. */
function name(b: ModelBuilder, e: Elevation) {
  const size = 0.31;
  b.use(LETTER, 0x3c3c3c);

  for (const [word, [l, r]] of NAME) {
    const letters = [...word];
    const widths = letters.map((letter) => widthOf(letter) * size);

    const gap =
      (r - l - widths.reduce((sum, wide) => sum + wide, 0)) /
      (letters.length - 1);

    let at = l + FROM;

    letters.forEach((letter, i) => {
      e.letters(letter, [at + widths[i] / 2, 3.44, 0.055], size, {
        flat: true,
      });
      at += widths[i] + gap;
    });
  }
}

/** A quarter of a ball, of sheets with seams between them. */
function hood(e: Elevation, middle: number) {
  const { b } = e;
  const [wide, high, out, foot] = [1.3, 1.2, 1.25, 2.64];

  const spot = (around: number, up: number, more = 0): Vec => {
    const [turn, lift] = [Math.PI * around, (Math.PI / 2) * up];

    return e.at([
      middle - Math.cos(turn) * Math.cos(lift) * (wide + more),
      foot + Math.sin(lift) * (high + more),
      Math.sin(turn) * Math.cos(lift) * (out + more) + 0.02,
    ]);
  };

  const inside = e.at([middle, foot + 0.2, 0.1]);
  const sheets = 9;
  const steps = 5;

  for (let i = 0; i < sheets; i++) {
    b.use(METAL);

    for (let k = 0; k < steps; k++)
      b.quad(
        inside,
        spot(i / sheets, k / steps),
        spot((i + 1) / sheets, k / steps),
        spot((i + 1) / sheets, (k + 1) / steps),
        spot(i / sheets, (k + 1) / steps)
      );

    if (!i) continue;
    b.use(SEAM);

    for (let k = 0; k < steps - 1; k++)
      b.quad(
        inside,
        spot(i / sheets - 0.008, k / steps, 0.015),
        spot(i / sheets + 0.008, k / steps, 0.015),
        spot(i / sheets + 0.008, (k + 1) / steps, 0.015),
        spot(i / sheets - 0.008, (k + 1) / steps, 0.015)
      );
  }

  // Its hem, and what's under it, with a lamp.
  const hem = Array.from({ length: sheets + 1 }, (_, i) =>
    spot(i / sheets, 0, 0.02)
  );

  const down = (points: Vec[], by: number) =>
    points.map(([x, y, z]): Vec => [x, y - by, z]);

  b.use(SEAM);
  b.loft([down(hem, 0.12), hem], { caps: false, ring: false });
  b.use(TIMBER, 0x2a2a2a);
  b.polygon(e.at([middle, foot + 1, 0.4]), down(hem, 0.1));
  b.use(0x808080, 0xffffff);
  e.disc(middle, foot - 0.22, 0.09, 0.06, { sides: 8, back: 0 });
}

/** Two leaves under a board with the name on it, in a wide white frame. */
function entrance(e: Elevation, middle: number) {
  const { b } = e;
  const [l, r] = [middle - 0.95, middle + 0.95];
  const [foot, head] = [-0.72, 1.86];

  b.use(DOOR);
  strip(e, [l, r], [foot, head], 0.03);

  for (const [p, q] of [
    [l + 0.12, middle - 0.06],
    [middle + 0.06, r - 0.12],
  ]) {
    b.use(PANEL);
    strip(e, [p, q], [foot + 0.18, foot + 0.86], 0.045);
    b.use(0x3e3e3e, 0x606060);
    strip(e, [p, q], [foot + 1, head - 0.14], 0.045);
  }

  b.use(IRON);
  strip(e, [middle - 0.012, middle + 0.012], [foot, head], 0.05);
  b.use(FRAME);
  strip(e, [l, r], [head, 1.95], 0.07);

  for (const u of [l - 0.18, r])
    e.block([u, u + 0.18], [LOW, 2.44], 0.1, 0, "upright");

  b.use(IRON);
  strip(e, [l, r], [1.95, 2.44], 0.05);
  b.use(LETTER, 0x505050);
  e.letters("SHEPHERDS ARMS", [middle, 2.1, 0.055], 0.17, { flat: true });

  b.use(STEP);
  e.moulding(
    [l - 0.18, r + 0.18],
    [
      ...[2, 1, 0].flatMap((i): Span[] => [
        [0.34 + 0.28 * i, i === 2 ? LOW : foot - 0.17 * (i + 1)],
        [0.34 + 0.28 * i, foot - 0.17 * i],
      ]),
      [0, foot],
    ]
  );
}

/** What's screwed to the wall between the windows. */
function fittings(b: ModelBuilder, e: Elevation) {
  // The menus, in a dark case.
  const [l, r] = over([15.4, 17.05]);
  b.use(TIMBER);
  e.block([l, r], [0.55, 1.55], 0.09, 0);
  b.use(IRON, 0x101010);
  strip(e, [l + 0.07, r - 0.07], [0.62, 1.48], 0.095);
  b.use(PAPER, 0x202020);

  for (const u of [l + 0.17, l + 0.63])
    strip(e, [u, u + 0.38], [0.85, 1.14], 0.1);

  // A notice over the street number.
  const notice = 12.3 + FROM;
  b.use(PAPER);
  strip(e, [notice - 0.17, notice + 0.17], [0.72, 1.2], 0.035);
  b.use(TIMBER);
  strip(e, [notice - 0.11, notice + 0.11], [0.95, 1.12], 0.04);
  b.use(IRON);
  strip(e, [notice - 0.09, notice + 0.09], [0.83, 0.86], 0.04);
  e.letters("285", [notice, 0.44, 0.03], 0.17, { flat: true });

  // Lamps either side of the door.
  for (const u of [12.42, 15.42]) {
    b.use(IRON);
    e.block([u + FROM - 0.07, u + FROM + 0.07], [1.72, 1.98], 0.18, 0);
    b.use(0x808080, 0xffffff);
    strip(e, [u + FROM - 0.045, u + FROM + 0.045], [1.75, 1.8], 0.185);
  }

  // A small round sign, hung edge on.
  const hung = 16.2 + FROM;
  b.use(IRON);
  e.block([hung - 0.015, hung + 0.015], [2.34, 2.38], 0.62, 0);
  b.loft(
    [-0.025, 0.025].map((side) =>
      Array.from({ length: 10 }, (_, i): Vec => {
        const turn = (Math.PI * i) / 5;

        return e.at([
          hung + side,
          2.02 + Math.sin(turn) * 0.3,
          0.36 + Math.cos(turn) * 0.23,
        ]);
      })
    )
  );

  // Lamps on arms, for the name and the wall.
  b.sides = 5;

  for (const u of [5.1, 8.3, 19.7]) {
    const at = u + FROM;
    b.use(IRON);
    b.cylinder(e.at([at, 4.25, 0]), e.at([at - 0.25, 4.34, 0.62]), 0.018);
    b.cylinder(
      e.at([at - 0.25, 4.36, 0.62]),
      e.at([at - 0.25, 4.16, 0.56]),
      0.06
    );
    b.use(0x808080, 0xffffff);
    e.block([at - 0.29, at - 0.21], [4.12, 4.15], 0.59, 0.51);
  }

  // The tall sign, out over the footpath.
  const tall = 22.45 + FROM;
  b.use(DARK);
  e.block([tall - 0.05, tall + 0.05], [3, 6.1], 0.98, 0.16);
  b.use(BAND);

  for (const side of [-0.055, 0.055]) {
    const face: Vec[] = [
      [tall + side, 3.12, 0.26],
      [tall + side, 3.12, 0.88],
      [tall + side, 5.98, 0.88],
      [tall + side, 5.98, 0.26],
    ];

    e.face(face, [side, 0, 0]);
  }

  b.use(IRON);

  for (const y of [3.4, 5.7])
    e.block([tall - 0.02, tall + 0.02], [y - 0.02, y + 0.02], 0.17, 0);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const e = ruled(b, NORTH, CORNER);
  const line = [NORTH, CORNER, SOUTH];

  parapet(b, e);

  b.use(DARK);
  course(b, line, [
    [0.03, 6.66],
    [0.12, 6.7],
    [0.14, 6.84],
    [0.3, 6.93],
    [0.33, 7.03],
    [0.03, 7.08],
  ]);
  b.use(BAND);
  course(b, line, [
    [0.02, 3.3],
    [0.045, 3.3],
    [0.045, 3.84],
  ]);
  b.use(DARK);
  course(b, line, [
    [0.045, 3.84],
    [0.13, 3.9],
    [0.16, 4.02],
    [0, 4.08],
  ]);

  for (const [u, glow] of UPPER)
    sash(
      e,
      glass,
      { u: over(u), y: [4.94, 6.54] },
      { trim: FRAME, across: 2, up: 2, wide: 0.18, glow }
    );

  for (const u of LOWER)
    sash(
      e,
      glass,
      { u: over(u), y: [0.86, 2.68] },
      { trim: FRAME, bars: TIMBER, across: 2, up: 2, wide: 0.2, glow: 0x74 }
    );

  const door = 13.9 + FROM;
  hood(e, door);
  entrance(e, door);
  name(b, e);
  fittings(b, e);

  return { solid: b.build(), glass: glass.build() };
}

export const shepherdsArms: Civic = {
  id: "shepherdsArms",
  name: "The Shepherds Arms Hotel",
  osm: 819465163,
  site: [1748246.5, 5428836.8, 39.9],
  create,
};
