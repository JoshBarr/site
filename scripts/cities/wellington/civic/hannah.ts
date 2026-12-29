import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign, widthOf } from "./letters";
import type { Place } from "./plan";
import { block, FlatLetters, panel, Side, type Span } from "./sides";
import type { Civic } from "./types";

// The Hannah Playhouse, Wellington's theatre of 1973, by James Beard: a frame
// of rough concrete on its corner with a great steel roof stood on top. The
// council's block has the walls and the roof's true shape, all plain and
// dark. This is the frame, what's set in it, and the sheets and ribs of the
// roof, off Heritage New Zealand's photo from the corner (no date given), the
// city council's of it at night (2022) and SOSBrutalism's (no date either).
//
// The Cambridge Terrace side is measured off the night photo, which is
// square to it. The roof's foot is lit all round after dark, as there.
//
// Guessed: most of the Courtenay Place side, which has a tree before it in
// every photo: the first window and the glass verandah show, and the rest
// goes on as they do. The two sides no street sees have the roof alone.
// What's on at the theatre changes, so its posters are plain.

const CONCRETE = 0x969696;
const BEAM = 0xa6a6a6;
const JOINT = 0x767676;
const SHADE = 0x4c4c4c;
const SLAT = 0x3a3a3a;
const INSIDE = 0x3c3c3c;
const TIMBER = 0x5e5e5e;
const STEEL = 0x9c9c9c;
const LAP = 0x6f6f6f;
const RIB = 0xb0b0b0;
const PAPER = 0xc4c4c4;
const LETTER = 0x454545;
const LAMP_OFF = 0x808080;

const GROUND = -0.6;
const FASCIA: Span = [8.9, 9.85];
const FLOOR: Span = [6.05, 6.75];
const UPPER: Span = [6.75, 8.9];
const FIRST: Span = [3.6, 6.05];
const BAR: Span = [0.6, 2.8];

const POST_OUT = 0.24;
const BEAM_OUT = 0.3;
const FASCIA_OUT = 0.38;

const NAME = "HANNAH PLAYHOUSE";

/** Between two letters, of their height. */
const GAP = 0.06;

interface Feet {
  readonly [letter: string]: readonly Place[] | undefined;
}

/** Where the letters of its name have feet: how far along, and at 0 or 1. */
const FEET_OF: Feet = {
  A: [
    [0.09, 0.04],
    [0.77, 0.04],
  ],
  E: [
    [0.12, 0.04],
    [0.12, 0.96],
  ],
  H: [
    [0.12, 0.04],
    [0.74, 0.04],
    [0.12, 0.96],
    [0.74, 0.96],
  ],
  L: [
    [0.12, 0.04],
    [0.12, 0.96],
  ],
  N: [
    [0.12, 0.04],
    [0.12, 0.96],
    [0.74, 0.96],
  ],
  P: [
    [0.12, 0.04],
    [0.12, 0.96],
  ],
  U: [
    [0.12, 0.96],
    [0.74, 0.96],
  ],
  Y: [
    [0.4, 0.04],
    [0.07, 0.96],
    [0.73, 0.96],
  ],
};

const terrace = new Side([3.7, 16.6], [13.5, -5.4]);
const courtenay = new Side([-16, 12.4], [3.7, 16.6]);

/** A flat piece of any shape on a wall: along and up, going round it. */
function shape(b: ModelBuilder, side: Side, points: Place[], off: number) {
  b.polygon(
    side.at(points[0][0], off - 9, points[0][1]),
    points.map(([u, y]) => side.at(u, off, y))
  );
}

/** Concrete cast against boards: a wall with the joints left in it. */
function boarded(b: ModelBuilder, side: Side, [l, r]: Span, [low, high]: Span) {
  b.use(CONCRETE);
  panel(b, side, [l, r], [low, high], 0.05);
  b.use(JOINT);
  const count = Math.round((r - l) / 0.93);

  for (let i = 1; i < count; i++) {
    const u = l + ((r - l) * i) / count;
    panel(b, side, [u - 0.025, u + 0.025], [low, high], 0.06);
  }
}

/** A tall window behind dark upright slats, with the lamps on inside. */
function slatted(
  b: ModelBuilder,
  side: Side,
  [l, r]: Span,
  [low, high]: Span,
  glow: number
) {
  b.use(INSIDE, glow);
  panel(b, side, [l, r], [low, high], 0.05);

  // A row of lamps on the ceiling.
  if (glow > 0x606060) {
    b.use(LAMP_OFF, 0xffffff);

    for (let u = l + 0.7; u < r - 0.3; u += 1.1)
      panel(b, side, [u, u + 0.16], [high - 0.62, high - 0.5], 0.06);
  }

  b.use(SLAT);
  const count = Math.round((r - l) / 0.36);

  for (let i = 0; i <= count; i++) {
    const u = l + 0.05 + ((r - l - 0.1) * i) / count;
    block(b, side, [u - 0.05, u + 0.05], [low, high], 0.2);
  }

  panel(b, side, [l, r], [low + 0.62, low + 0.74], 0.12);
  panel(b, side, [l, r], [high - 0.1, high], 0.21);
  panel(b, side, [l, r], [low, low + 0.1], 0.21);
}

/** A framed window standing out from the wall. */
function oriel(
  b: ModelBuilder,
  side: Side,
  [l, r]: Span,
  [low, high]: Span,
  off: number,
  glow: number
) {
  b.use(SLAT);
  block(b, side, [l, r], [low, high], off, { top: true, foot: true });
  const middle = (low + high) / 2 + 0.05;

  for (const up of [
    [low + 0.2, middle - 0.06],
    [middle + 0.06, high - 0.22],
  ] as const) {
    b.use(0x707070, glow);
    panel(b, side, [l + 0.16, r - 0.16], up, off + 0.02);
  }
}

/** The bar's windows on the street: timber, with the lower half frosted. */
function bar(b: ModelBuilder, side: Side, [l, r]: Span, lights: number) {
  b.use(TIMBER);
  block(b, side, [l, r], [GROUND, BAR[0]], 0.12, { top: true });
  panel(b, side, [l, r], [BAR[1], BAR[1] + 0.2], 0.12);
  const wide = (r - l) / lights;
  const half = BAR[0] + 1.05;

  for (let i = 0; i < lights; i++) {
    const across: Span = [l + wide * i + 0.05, l + wide * (i + 1) - 0.05];
    b.use(0x747474, 0x828282);
    panel(b, side, across, [BAR[0] + 0.08, half], 0.07);
    b.use(INSIDE, 0x6c6c6c);
    panel(b, side, across, [half, BAR[1]], 0.07);

    // What's on the wall behind the bar, and a lamp hung over each table.
    b.use(SHADE, 0x5a5a5a);
    panel(
      b,
      side,
      [across[0] + 0.12, across[1] - wide * 0.4],
      [half + 0.1, half + 0.5],
      0.08
    );
    b.use(LAMP_OFF, 0xffffff);
    const lamp = across[0] + wide * 0.62;
    panel(b, side, [lamp, lamp + 0.14], [BAR[1] - 0.42, BAR[1] - 0.28], 0.08);
  }

  b.use(TIMBER);

  for (let i = 0; i <= lights; i++) {
    const u = l + wide * i;
    block(b, side, [u - 0.05, u + 0.05], [BAR[0], BAR[1]], 0.13);
  }
}

/** A poster in its frame. */
function poster(
  b: ModelBuilder,
  side: Side,
  [l, r]: Span,
  [low, high]: Span,
  off: number
) {
  b.use(PAPER, 0x303030);
  panel(b, side, [l, r], [low, high], off + 0.02);
  b.use(SHADE, 0x181818);
  const edge = Math.min(0.12, (r - l) * 0.16);
  panel(b, side, [l + edge, r - edge], [low + edge, high - edge], off + 0.03);
}

function letters(
  b: ModelBuilder,
  side: Side,
  text: string,
  u: number,
  y: number,
  size: number,
  off: number,
  serif = true
) {
  sign(b, text, side.at(u, off, y), side.way, { size, depth: 0.02 });

  if (!serif) return;

  for (const [i, letter] of [...text].entries())
    for (const [x, foot] of FEET_OF[letter] ?? []) {
      const start = i ? widthOf(text.slice(0, i)) + GAP : 0;
      const at = u + (start + x) * size;
      const low = y + (foot - 0.045) * size;
      panel(
        b,
        side,
        [at - 0.17 * size, at + 0.17 * size],
        [low, low + 0.09 * size],
        off + 0.02
      );
    }
}

/** How much further what stands out from both walls runs to meet at the corner. */
const MITRE = 0.81;

/** Posts from the ground up, and the beams that lie on them. */
function frame(
  b: ModelBuilder,
  side: Side,
  posts: readonly Span[],
  [atLeft, atRight]: readonly [left: number, right: number]
) {
  b.use(CONCRETE);

  for (const across of posts)
    block(b, side, across, [GROUND, FASCIA[0]], POST_OUT);

  b.use(BEAM);

  for (const [up, out] of [
    [FLOOR, BEAM_OUT],
    [FASCIA, FASCIA_OUT],
  ] as const)
    block(b, side, [-atLeft * out, side.length + atRight * out], up, out, {
      top: true,
      foot: true,
    });

  // Where one cast length of the fascia meets the next.
  b.use(JOINT);

  for (let u = 5.1; u < side.length - 1; u += 4.45) {
    panel(b, side, [u - 0.02, u + 0.02], FASCIA, FASCIA_OUT + 0.01);
    panel(b, side, [u + 0.4, u + 0.44], FLOOR, BEAM_OUT + 0.01);
  }
}

/** Glass laid sloping back to a wall, in its bars. */
function slopingGlass(
  b: ModelBuilder,
  side: Side,
  [l, r]: Span,
  [low, high]: Span,
  [out, back]: Span,
  glow: number
) {
  const inside = side.at((l + r) / 2, -5, low - 5);
  b.use(0x6c6c6c, glow);
  b.quad(
    inside,
    side.at(l, out, low),
    side.at(r, out, low),
    side.at(r, back, high),
    side.at(l, back, high)
  );
  b.use(PAPER);
  const count = Math.round((r - l) / 0.62);

  for (let i = 0; i <= count; i++) {
    const u = l + ((r - l) * i) / count;
    b.quad(
      inside,
      side.at(u - 0.03, out + 0.03, low + 0.03),
      side.at(u + 0.03, out + 0.03, low + 0.03),
      side.at(u + 0.03, back + 0.03, high + 0.03),
      side.at(u - 0.03, back + 0.03, high + 0.03)
    );
  }

  b.use(SHADE);

  for (const u of [l, r])
    b.triangle(
      side.at((l + r) / 2, back, low),
      side.at(u, back, low),
      side.at(u, out, low),
      side.at(u, back, high)
    );
}

/** The side on Cambridge Terrace: bar, stair and the way in. */
function terraceSide(b: ModelBuilder) {
  const side = terrace;

  const posts: Span[] = [
    [-POST_OUT * MITRE, 0.98],
    [4.75, 5.4],
    [9.25, 9.85],
    [13.75, 14.15],
    [18.1, 18.9],
    [22.6, 23.3],
  ];

  frame(b, side, posts, [MITRE, 0]);

  slatted(b, side, [0.98, 4.75], UPPER, 0x707070);
  boarded(b, side, [5.4, 9.25], UPPER);
  boarded(b, side, [9.85, 13.75], UPPER);
  b.use(CONCRETE);
  panel(b, side, [13.75, 18.6], UPPER, 0.05);

  // The upper windows at the right, beyond the hoarding and before it.
  oriel(b, side, [13, 14.1], [6.5, 8.8], 0.6, 0x2c2c2c);
  oriel(b, side, [18.2, 21.2], [6.6, 8.75], 0.7, 0x4a4a4a);
  oriel(b, side, [21.35, 24], [6.8, 8.75], 0.35, 0x303030);

  // A window with the stair going up across it.
  slatted(b, side, [0.98, 4.75], FIRST, 0x363636);
  b.use(BEAM);
  shape(
    b,
    side,
    [
      [2.95, FIRST[1]],
      [4.75, 4.65],
      [4.75, FIRST[1]],
    ],
    0.23
  );
  b.use(CONCRETE);
  panel(b, side, [4.4, 4.75], [FIRST[0], 4.95], 0.23);
  boarded(b, side, [5.4, 9.25], FIRST);
  b.use(SHADE);
  shape(
    b,
    side,
    [
      [5.4, FIRST[0]],
      [7.2, FIRST[0]],
      [5.4, 4.75],
    ],
    0.08
  );
  oriel(b, side, [7.05, 8.8], [3.45, 5.95], 0.75, 0x3c3c3c);

  // The wall over the bar.
  b.use(SHADE);
  panel(b, side, [0.98, 9.25], [BAR[1], FIRST[0]], 0.05);
  b.use(CONCRETE);
  panel(b, side, [0.98, 9.25], [3.05, FIRST[0]], 0.12);

  bar(b, side, [0.98, 4.75], 4);
  bar(b, side, [5.4, 8.2], 3);
  oriel(b, side, [8.2, 9.25], [GROUND, BAR[1]], 0.14, 0x464646);
  poster(b, side, [0.25, 0.72], [1.35, 2.15], POST_OUT);
  poster(b, side, [4.85, 5.3], [1.35, 2.15], POST_OUT);
  poster(b, side, [9.32, 9.78], [1.35, 2.15], POST_OUT);

  // The wall with the great poster, and the stair's foot coming out of it.
  boarded(b, side, [9.85, 13.75], [GROUND, FIRST[1]]);
  b.use(PAPER, 0x484848);
  block(b, side, [10.05, 13.4], [1.95, 3.75], 0.16, { top: true });
  b.use(SHADE, 0x343434);
  panel(b, side, [10.2, 11.6], [2.1, 3.1], 0.17);
  panel(b, side, [11.8, 13.2], [2.1, 2.3], 0.17);
  panel(b, side, [10.2, 12.4], [3.25, 3.58], 0.17);
  b.use(BEAM);
  shape(
    b,
    side,
    [
      [9.85, 1.85],
      [13.75, GROUND + 0.1],
      [13.75, GROUND + 0.8],
      [9.85, 2.35],
    ],
    0.14
  );

  b.use(LETTER);
  letters(b, side, NAME, 0.7, 9.1, 0.54, FASCIA_OUT + 0.01);

  wayIn(b, side);
  hoarding(b, side);

  // The way through to the back at the far end.
  b.use(SLAT, 0x0c0c0c);
  panel(b, side, [18.9, side.length], [GROUND, FIRST[1]], 0.05);
}

/** The theatre's door, under its flat canopy. */
function wayIn(b: ModelBuilder, side: Side) {
  boarded(b, side, [14.15, 18.1], [4.9, FIRST[1]]);
  b.use(BEAM);
  block(b, side, [13.1, 18.9], [4.62, 4.92], 0.9, { top: true, foot: true });
  slopingGlass(b, side, [14.1, 18.6], [3.98, 4.62], [1.1, 0.35], 0x3a3a3a);

  // The canopy, round the plain one the block has.
  const [l, r, out, low] = [12.4, 20.6, 3.08, 3.44];
  b.use(SHADE);
  block(b, side, [l, r], [low, 3.98], out, { top: true });
  b.use(0x707070, 0x6a6a6a);
  b.quad(
    side.at(16, 1, 6),
    side.at(l, 0, low),
    side.at(r, 0, low),
    side.at(r, out, low),
    side.at(l, out, low)
  );
  b.use(LAMP_OFF, 0xffffff);

  for (const u of [14.9, 16.4, 17.9])
    b.quad(
      side.at(u, 1.2, 6),
      side.at(u - 0.12, 1.4, 3.42),
      side.at(u + 0.12, 1.4, 3.42),
      side.at(u + 0.12, 1.64, 3.42),
      side.at(u - 0.12, 1.64, 3.42)
    );

  b.use(CONCRETE);

  for (const u of [14.35, 18.35])
    block(b, side, [u - 0.22, u + 0.22], [3.05, 3.44], 2.2, { foot: true });

  b.use(CONCRETE, 0x1c1c1c);
  panel(b, side, [14.15, 18.1], [GROUND, 3.45], 0.06);
  b.use(JOINT);

  for (let y = 0; y < 3; y += 0.6)
    panel(b, side, [14.15, 18.1], [y, y + 0.03], 0.07);

  b.use(LETTER);
  letters(b, side, "Theatre Entrance", 14.6, 2.45, 0.32, 0.08, false);

  b.use(SLAT);
  block(b, side, [14.35, 16.1], [GROUND, 2.1], 0.1, { top: true });
  b.use(INSIDE, 0x8c8c8c);

  for (const u of [14.45, 15.28])
    panel(b, side, [u, u + 0.72], [GROUND + 0.15, 2], 0.11);

  poster(b, side, [16.9, 17.8], [0.3, 1.5], 0.08);
}

/** The white hoarding with the theatre's name, on the block's own box. */
function hoarding(b: ModelBuilder, side: Side) {
  const [l, r]: Span = [13.35, 18.35];
  const [low, high]: Span = [6.35, 9.45];
  const out = 1.62;
  b.use(0xc8c8c8, 0x1e1e1e);
  block(b, side, [l, r], [low, high], out, {
    top: true,
    foot: true,
    back: 0.4,
  });

  b.use(LETTER);

  const across = (text: string, size: number) =>
    (l + r) / 2 - (widthOf(text) * size) / 2;

  letters(
    b,
    side,
    "www.hannahplayhouse.org.nz",
    (l + r) / 2 - (widthOf("www.hannahplayhouse.org.nz") * 0.25) / 2,
    9.08,
    0.25,
    out + 0.01,
    false
  );
  letters(b, side, "HANNAH", across("HANNAH", 0.42), 7.12, 0.42, out + 0.01);
  letters(
    b,
    side,
    "PLAYHOUSE",
    across("PLAYHOUSE", 0.24),
    6.78,
    0.24,
    out + 0.01
  );

  // The mark over it: dark sky, and the roof as a white shape before it.
  b.use(LETTER);
  panel(b, side, [14.9, 16.8], [7.72, 8.9], out + 0.01);
  b.use(0xd4d4d4, 0x202020);
  shape(
    b,
    side,
    [
      [14.9, 7.72],
      [16.8, 7.72],
      [16.45, 8.3],
      [15.3, 8.12],
    ],
    out + 0.02
  );
}

/** The side on Courtenay Place, with the bar's verandah along it. */
function courtenaySide(b: ModelBuilder) {
  const side = courtenay;
  const end = side.length;

  const posts: Span[] = [
    [0, 0.6],
    [5.05, 5.7],
    [10.05, 10.7],
    [14.95, 15.6],
    [end - 0.98, end + POST_OUT * MITRE],
  ];

  frame(b, side, posts, [0, MITRE]);
  b.use(LETTER);
  letters(
    b,
    side,
    NAME,
    end - 0.9 - widthOf(NAME) * 0.54,
    9.1,
    0.54,
    FASCIA_OUT + 0.01
  );

  for (const [i, across] of (
    [
      [0.6, 5.05],
      [5.7, 10.05],
      [10.7, 14.95],
      [15.6, end - 0.98],
    ] as const
  ).entries()) {
    slatted(b, side, across, UPPER, i === 1 ? 0x363636 : 0x686868);
    slatted(b, side, across, [4.9, FIRST[1]], 0x363636);
    bar(b, side, across, 4);
  }

  verandah(b, side);
}

/** The bar's verandah: dark boards round its edge, and glass sloping up. */
function verandah(b: ModelBuilder, side: Side) {
  // Just big enough to hold the plain one the block has.
  const OUT = 2.95;
  const [l, r]: Span = [-0.05, side.length + 0.18];
  slopingGlass(b, side, [l, r], [4.12, 4.85], [OUT - 0.15, 0.1], 0x343434);
  b.use(0x6c6c6c);
  block(b, side, [l, r], [3.95, 4.12], OUT + 0.06, { top: true });
  b.use(SLAT);
  block(b, side, [l, r], [3.24, 3.95], OUT);
  b.use(0x6a6a6a, 0x5c5c5c);
  b.quad(
    side.at((l + r) / 2, 1, 8),
    side.at(l, 0.05, 3.25),
    side.at(r, 0.05, 3.25),
    side.at(r, OUT - 0.05, 3.25),
    side.at(l, OUT - 0.05, 3.25)
  );
  b.use(SLAT);
  panel(b, side, [l, r], [2.95, 3.3], 0.14);

  // The bar's name along it, and on its end toward Cambridge Terrace.
  const name = "THE TASTING ROOM";
  const size = 0.32;
  b.use(PAPER, 0xb0b0b0);
  letters(b, side, name, r - 7.2, 3.45, size, OUT + 0.01, false);
  letters(b, side, name, 5.4, 3.45, size, OUT + 0.01, false);
  const [outer, inner] = [side.at(r, OUT, 0), side.at(r, 0, 0)];
  const end = new Side([outer[0], outer[2]], [inner[0], inner[2]]);
  const small = 2.3 / widthOf(name);
  letters(b, end, name, 0.2, 3.5, small, 0.01, false);
  b.use(LAMP_OFF, 0xffffff);

  for (let u = 1.6; u < r - 0.6; u += 2.4)
    b.quad(
      side.at(u, 1.4, 6),
      side.at(u - 0.1, 1.3, 3.23),
      side.at(u + 0.1, 1.3, 3.23),
      side.at(u + 0.1, 1.5, 3.23),
      side.at(u - 0.1, 1.5, 3.23)
    );

  // The one post it has at the corner.
  b.use(PAPER);
  block(b, side, [r - 0.35, r - 0.25], [GROUND, 3.3], OUT - 0.15, {
    back: OUT - 0.25,
  });
}

type Edge = readonly Vec[];

/** Where an edge that climbs from corner to corner is at a height. */
function edgeAt(edge: Edge, y: number): Vec {
  const next = Math.max(
    1,
    edge.findIndex((p) => p[1] >= y - 1e-6)
  );

  const [p, q] = [edge[next - 1], edge[next]];
  const t = Math.min(1, Math.max(0, (y - p[1]) / (q[1] - p[1])));

  return [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t];
}

const mix = (p: Vec, q: Vec, t: number): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

const FEET = 10;
const KNEE = 15.4;
const RIDGE = 21.52;
const HEART: Vec = [-1, 9, 3];

// The roof's corners, off the council's block, its foot carried down level.
const SOUTH: Vec = [3.49, FEET, 15.72];
const WEST: Vec = [-14.23, FEET, 11.48];
const NORTH: Vec = [-5.7, FEET, -9.17];
const EAST: Vec = [12.43, FEET, -4.79];
const SOUTH_KNEE: Vec = [2.22, KNEE, 13.78];
const WEST_KNEE: Vec = [-12.18, KNEE, 10.28];
const NORTH_TOP: Vec = [-3.34, RIDGE, -4.55];
const EAST_TOP: Vec = [7.03, RIDGE, -2.05];

/** The light on the roof from the lamps along its foot. */
function washed(y: number) {
  const up = Math.max(0, 1 - (y - FEET) / 9);
  const level = Math.round(0x26 + 0x8a * up ** 1.8);

  return level * 0x010101;
}

const lift = (p: Vec, out: Vec, by: number): Vec => [
  p[0] + out[0] * by,
  p[1] + out[1] * by,
  p[2] + out[2] * by,
];

/** One flat of the roof, in sheets lapped one over another. */
function sheets(
  b: ModelBuilder,
  left: Edge,
  right: Edge,
  out: Vec,
  step: number
) {
  const low = left[0][1];
  const high = left[left.length - 1][1];

  /** From one height to another, or a corner where the edges meet. */
  const band = (y: number, top: number, by: number) => {
    const [p, q] = [edgeAt(left, y), edgeAt(right, y)];
    const [r, s] = [edgeAt(right, top), edgeAt(left, top)];
    const place = [p, q, r, s].map((at) => lift(at, out, by));

    if (Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.02)
      b.triangle(HEART, place[0], place[1], place[2]);

    if (Math.hypot(r[0] - s[0], r[2] - s[2]) > 0.02)
      b.triangle(HEART, place[0], place[2], place[3]);
  };

  // The knee's a stop too, so that no sheet cuts its corner.
  const stops = [low, high, ...left.slice(1, -1).map((p) => p[1])];

  for (let y = low + step; y < high - 0.1; y += step) stops.push(y);
  stops.sort((p, q) => p - q);

  for (let i = 1; i < stops.length; i++) {
    const [y, top] = [stops[i - 1], stops[i]];

    if (top - y < 0.01) continue;
    b.use(STEEL, washed(y));
    band(y, top, 0.05);
    b.use(LAP, washed(y + 5));
    band(y, Math.min(top, y + 0.07), 0.07);
  }
}

/** A rib up a side of the roof that folds along a line between corners. */
function foldedRib(b: ModelBuilder, p: Vec, q: Vec, fold: Edge, out: Vec) {
  let [near, middle] = [Infinity, p];

  // Where it comes nearest to the fold's where it bends.
  for (let i = 1; i < 200; i++) {
    const at = mix(fold[0], fold[1], i / 200);
    const t = (at[1] - p[1]) / (q[1] - p[1]);
    const on = mix(p, q, t);
    const gap = Math.hypot(at[0] - on[0], at[2] - on[2]);

    if (gap < near && t > 0 && t < 1) [near, middle] = [gap, at];
  }

  rib(b, p, middle, out);
  rib(b, middle, q, out);
}

const rib = (b: ModelBuilder, p: Vec, q: Vec, out: Vec) =>
  rail(b, lift(p, out, 0.05), lift(q, out, 0.05), out, 0.09, 0.16);

/** A square bar lying on the roof, with no underside. */
function rail(
  b: ModelBuilder,
  p: Vec,
  q: Vec,
  out: Vec,
  half: number,
  tall: number
) {
  const run = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];

  const across: Vec = [
    run[1] * out[2] - run[2] * out[1],
    run[2] * out[0] - run[0] * out[2],
    run[0] * out[1] - run[1] * out[0],
  ];

  const size = Math.hypot(...across) / half;

  const corner = (at: Vec, side: number, up: number): Vec => [
    at[0] + (across[0] / size) * side + out[0] * up,
    at[1] + (across[1] / size) * side + out[1] * up,
    at[2] + (across[2] / size) * side + out[2] * up,
  ];

  const inside = mix(p, q, 0.5);

  for (const [s1, u1, s2, u2] of [
    [-1, 0, -1, tall],
    [-1, tall, 1, tall],
    [1, tall, 1, 0],
  ])
    b.quad(
      inside,
      corner(p, s1, u1),
      corner(p, s2, u2),
      corner(q, s2, u2),
      corner(q, s1, u1)
    );
}

function roof(b: ModelBuilder) {
  const LAPS = 0.42;
  const TO_TERRACE: Vec = [0.87, 0.32, 0.38];
  const TO_COURTENAY: Vec = [-0.22, 0.29, 0.93];
  const TO_SKY: Vec = [-0.08, 0.94, 0.34];
  const TO_NORTH: Vec = [0.22, 0.32, -0.92];
  const TO_WEST: Vec = [-0.87, 0.3, -0.39];

  // Its two long sides fold a little, from the low corner to the top.
  const southFold: Edge = [SOUTH, EAST_TOP];
  const westFold: Edge = [WEST, NORTH_TOP];
  const east: Edge = [EAST, EAST_TOP];
  const north: Edge = [NORTH, NORTH_TOP];

  sheets(b, southFold, east, TO_TERRACE, LAPS);
  sheets(b, [SOUTH, SOUTH_KNEE, EAST_TOP], southFold, [0.85, 0.34, 0.39], LAPS);
  sheets(b, [WEST, WEST_KNEE], [SOUTH, SOUTH_KNEE], TO_COURTENAY, LAPS);
  sheets(b, [WEST_KNEE, NORTH_TOP], [SOUTH_KNEE, EAST_TOP], TO_SKY, 0.62);
  sheets(b, east, north, TO_NORTH, LAPS);
  sheets(b, north, westFold, TO_WEST, LAPS);
  sheets(b, [WEST, WEST_KNEE, NORTH_TOP], westFold, [-0.87, 0.24, -0.42], LAPS);

  // The ribs of the long sides lean back as they climb.
  b.use(RIB, 0x5a5a5a);

  for (const [foot, head] of [
    [0.21, 0.87],
    [0.41, 0.56],
    [0.61, 0.28],
  ]) {
    foldedRib(
      b,
      mix(SOUTH, EAST, foot),
      mix(EAST_TOP, SOUTH_KNEE, head),
      southFold,
      TO_TERRACE
    );
    foldedRib(
      b,
      mix(WEST, NORTH, foot),
      mix(NORTH_TOP, WEST_KNEE, head),
      westFold,
      TO_WEST
    );
  }

  rib(b, mix(SOUTH, EAST, 0.81), EAST_TOP, TO_TERRACE);
  rib(b, mix(WEST, NORTH, 0.81), NORTH_TOP, TO_WEST);

  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const knee = mix(WEST_KNEE, SOUTH_KNEE, t);
    const top = mix(NORTH_TOP, EAST_TOP, t);
    rib(b, mix(WEST, SOUTH, t), knee, TO_COURTENAY);
    rib(b, knee, top, TO_SKY);
    rib(b, mix(NORTH, EAST, t), top, TO_NORTH);
  }

  // The pale capping along each edge of it.
  b.use(RIB, 0x747474);

  for (const [p, q, out] of [
    [SOUTH, SOUTH_KNEE, [0.6, 0.4, 0.69]],
    [SOUTH_KNEE, EAST_TOP, [0.55, 0.8, 0.24]],
    [WEST, WEST_KNEE, [-0.72, 0.4, 0.57]],
    [WEST_KNEE, NORTH_TOP, [-0.55, 0.8, -0.24]],
    [WEST_KNEE, SOUTH_KNEE, [-0.17, 0.7, 0.69]],
    [NORTH, NORTH_TOP, [-0.45, 0.42, -0.79]],
    [EAST, EAST_TOP, [0.76, 0.45, -0.46]],
    [NORTH_TOP, EAST_TOP, [0.14, 0.85, -0.5]],
  ] satisfies [Vec, Vec, Vec][])
    rail(b, p, q, out, 0.16, 0.16);
}

function create() {
  const b = new FlatLetters();
  terraceSide(b);
  courtenaySide(b);
  roof(b);

  return { solid: b.build() };
}

export const hannah: Civic = {
  id: "hannah",
  name: "Hannah Playhouse",
  osm: 257036856,
  site: [1749341.7, 5427106.7, 2.8],
  create,
};
