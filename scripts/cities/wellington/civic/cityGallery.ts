import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sign, widthOf } from "./letters";
import { block, FlatLetters, panel, pierced, Side, type Span } from "./sides";
import type { Civic } from "./types";

// City Gallery Wellington Te Whare Toi, in the city's library of 1940. The
// council's block has the building's shape and the bake its great windows
// and doors, but in a dark wall: so here's the pale stone it's faced with,
// left open at those, and what's cut in it or stands out from it.
//
// All of the front is off a Wikimedia Commons photo of it from across the
// square (2020 or so), and the ends off others by L Maule (2021) and Bengt
// Nyman (2019). The words over the windows are the old library's shelves.
// The two worn ones at the right, COMMERCE and HISTORY, are my reading.
// Heights are off the photo between the great windows and the roof.
//
// Guessed: that the board on the paving with the gallery's name is there
// still, and which small windows the ends have. What's on the banners
// changes, so they're plain.

const STONE = 0xb6b6b6;
const PALE = 0xc6c6c6;
const CUT = 0x808080;
const LINE = 0x8a8a8a;
const DARK = 0x3a3a3a;
const METAL = 0xd0d0d0;
const LAMP_OFF = 0x808080;

const HEAD = 6.17;
const SILL = 1.95;
const FOOT = -1.8;
const COURSE = 8;
const WINGS = 10.42;
const TOP = 12.97;

/** Where the middle part stands up over the wings. */
const MIDDLE: Span = [6.2, 49.2];

/** The great windows, as the bake has them, and the words over them. */
const WINDOWS: [Span, string][] = [
  [[2.72, 4.74], ""],
  [[7.92, 10.04], "PHILOSOPHY"],
  [[11.62, 13.64], "RELIGION"],
  [[15.22, 17.34], "SOCIOLOGY"],
  [[18.82, 20.94], "SCIENCE"],
  [[34.42, 36.54], "USEFUL ARTS"],
  [[38.12, 40.24], "COMMERCE"],
  [[41.72, 43.84], "FINE ARTS"],
  [[45.42, 47.54], "HISTORY"],
  [[50.62, 52.64], ""],
];

const DOORS: [Span, Span][] = [
  [
    [24.52, 25.14],
    [0.45, HEAD],
  ],
  [
    [26.32, 29.04],
    [0.05, HEAD],
  ],
  [
    [30.22, 30.84],
    [0.45, HEAD],
  ],
];

const middleOf = ([l, r]: Span) => (l + r) / 2;

/** A frame cut round a panel, as four lines. */
function frame(b: ModelBuilder, side: Side, [l, r]: Span, [low, high]: Span) {
  const THIN = 0.05;

  for (const [across, up] of [
    [
      [l, r],
      [low, low + THIN],
    ],
    [
      [l, r],
      [high - THIN, high],
    ],
    [
      [l, l + THIN],
      [low, high],
    ],
    [
      [r - THIN, r],
      [low, high],
    ],
  ] as const)
    panel(b, side, across, up, 0.06);
}

/** Words cut in the stone, about a middle. */
function words(
  b: ModelBuilder,
  side: Side,
  text: string,
  middle: number,
  y: number,
  size: number
) {
  const start = middle - (widthOf(text) * size) / 2;
  sign(b, text, side.at(start, 0.045, y), side.way, {
    size,
    depth: 0.015,
    weight: 0.11,
  });
}

/** A small window, with its bar and the lamps seen in it. */
function pane(b: ModelBuilder, side: Side, across: Span, up: Span) {
  b.use(DARK, 0x5e5e5e);
  panel(b, side, across, up, 0.06);
  b.use(LAMP_OFF, 0xc8c8c8);
  const lamp = up[0] + (up[1] - up[0]) * 0.24;
  panel(
    b,
    side,
    [across[0] + 0.08, across[1] - 0.08],
    [lamp, lamp + 0.05],
    0.07
  );
  b.use(LINE);
  const bar = up[0] + (up[1] - up[0]) * 0.5;
  panel(b, side, across, [bar, bar + 0.04], 0.07);
}

/** A flat pier with flutes cut in it. */
function fluted(
  b: ModelBuilder,
  side: Side,
  [l, r]: Span,
  up: Span,
  off: number
) {
  b.use(PALE);
  block(b, side, [l, r], up, off, { top: true });
  b.use(LINE);
  const count = Math.round((r - l) / 0.24);

  for (let i = 1; i < count; i++) {
    const u = l + ((r - l) * i) / count;
    panel(
      b,
      side,
      [u - 0.03, u + 0.03],
      [up[0] + 0.5, up[1] - 0.25],
      off + 0.01
    );
  }
}

/** The ends of the courses of stone, showing at a corner. */
function quoins(b: ModelBuilder, side: Side, u: number, [low, high]: Span) {
  b.use(CUT);

  for (let y = low; y < high; y += 0.72)
    panel(b, side, [u - 0.3, u + 0.3], [y, y + 0.05], 0.06);
}

/** The stone wall, and the windows upstairs. */
function stone(b: ModelBuilder, side: Side) {
  const openings: [Span, Span][] = [
    ...WINDOWS.map(([across]): [Span, Span] => [across, [SILL, HEAD]]),
    ...DOORS,
  ].sort(([[p]], [[q]]) => p - q);

  b.use(STONE, 0x0a0a0a);
  pierced(b, side, [FOOT, COURSE], openings, 0.04);
  panel(b, side, [0, side.length], [COURSE, WINGS], 0.04);
  panel(b, side, MIDDLE, [WINGS, TOP], 0.04);

  // The ledge under the upper windows, and the roof's edges.
  b.use(PALE);
  block(b, side, MIDDLE, [COURSE, COURSE + 0.2], 0.2, {
    top: true,
    foot: true,
  });
  block(b, side, [0, MIDDLE[0]], [WINGS - 0.2, WINGS + 0.05], 0.14, {
    top: true,
    foot: true,
    back: -0.3,
  });
  block(b, side, [MIDDLE[1], side.length], [WINGS - 0.2, WINGS + 0.05], 0.14, {
    top: true,
    foot: true,
    back: -0.3,
  });
  block(b, side, MIDDLE, [TOP - 0.2, TOP + 0.05], 0.2, {
    top: true,
    foot: true,
    back: -0.4,
  });

  // Two to each great window, and one wide one over the doors.
  for (const [across, word] of WINDOWS) {
    const u = middleOf(across);
    const [half, low, high] = word ? [0.5, 8.75, 10.6] : [0.42, 7.5, 9];

    for (const at of [u - 0.75, u + 0.75])
      pane(b, side, [at - half, at + half], [low, high]);
  }

  for (const [u, half] of [
    [22.75, 0.4],
    [24.75, 0.4],
    [27.68, 1.55],
    [30.6, 0.4],
    [32.6, 0.4],
  ])
    pane(b, side, [u - half, u + half], [8.75, 10.6]);
}

/** What's cut in the stone, and the piers between the windows. */
function carving(b: ModelBuilder, side: Side) {
  for (const [across, word] of [
    ...WINDOWS,
    [DOORS[1][0], "LITERATURE"] as const,
  ]) {
    b.use(PALE);

    if (word !== "LITERATURE")
      block(
        b,
        side,
        [across[0] - 0.1, across[1] + 0.1],
        [SILL - 0.18, SILL],
        0.18,
        { top: true, foot: true }
      );

    if (!word) continue;
    b.use(CUT);
    frame(b, side, [across[0] + 0.02, across[1] - 0.02], [6.62, 7.75]);
    words(b, side, word, middleOf(across), 7.03, word.length > 9 ? 0.23 : 0.27);

    // Small teeth over the window.
    const teeth = 9;

    for (let i = 0; i < teeth; i++) {
      const u = across[0] + ((across[1] - across[0]) * (i + 0.5)) / teeth;
      panel(b, side, [u - 0.06, u + 0.06], [6.28, 6.42], 0.06);
    }
  }

  for (const u of [10.83, 14.43, 18.08, 37.33, 40.98, 44.63])
    fluted(b, side, [u - 0.55, u + 0.55], [-0.5, 7.9], 0.14);

  for (const u of [25.73, 29.63])
    fluted(b, side, [u - 0.48, u + 0.48], [FOOT, 7.9], 0.4);

  for (const u of [7.4, 21.45, 24, 31.35, 33.9, 48.05])
    quoins(b, side, u, [-0.4, 7.8]);

  for (const u of [0.32, side.length - 0.32]) quoins(b, side, u, [-0.4, 10.2]);

  // Along the top: the name in three, bosses between, and a fringe.
  b.use(CUT);
  panel(b, side, MIDDLE, [11.02, 11.06], 0.05);
  words(b, side, "WELLINGTON", 14.6, 11.3, 0.62);
  words(b, side, "CENTRAL", 27.68, 11.3, 0.62);
  words(b, side, "LIBRARY", 40.8, 11.3, 0.62);

  for (const u of [7.4, 11, 18.2, 21.8, 23.8, 31.5, 33.6, 37.2, 44.4, 48])
    b.polygon(
      side.at(u, -5, 11.6),
      Array.from({ length: 6 }, (_, i) => {
        const turn = (i / 6) * 2 * Math.PI;

        return side.at(
          u + Math.cos(turn) * 0.24,
          0.05,
          11.6 + Math.sin(turn) * 0.24
        );
      })
    );

  const [l, r] = MIDDLE;
  const swags = 68;

  for (let i = 0; i < swags; i++) {
    const u = l + ((r - l) * (i + 0.5)) / swags;

    // Each hangs in a curve from one peg to the next.
    for (const [from, to, high, low] of [
      [-0.31, -0.13, 12.56, 12.32],
      [-0.13, 0.13, 12.32, 12.32],
      [0.13, 0.31, 12.32, 12.56],
    ])
      b.quad(
        side.at(u, -5, 12.4),
        side.at(u + from, 0.055, high),
        side.at(u + to, 0.055, low),
        side.at(u + to, 0.055, low + 0.09),
        side.at(u + from, 0.055, high + 0.09)
      );
  }
}

/** Either side of the doors: a shield, a banner, a small window and a pole. */
function entrance(b: ModelBuilder, side: Side) {
  for (const [u, banner] of [
    [22.85, 0x626262],
    [32.55, 0xc0c0c0],
  ]) {
    b.use(0x9a9a9a);
    b.polygon(side.at(u, -5, 7), [
      side.at(u - 0.36, 0.1, 7.6),
      side.at(u + 0.36, 0.1, 7.6),
      side.at(u + 0.36, 0.1, 6.9),
      side.at(u, 0.1, 6.65),
      side.at(u - 0.36, 0.1, 6.9),
    ]);
    b.use(banner);
    block(b, side, [u - 0.95, u + 0.95], [3.3, 6.2], 0.2, { top: true });
    b.use(DARK, 0x6a6a6a);
    panel(b, side, [u - 0.42, u + 0.42], [1.55, 2.9], 0.07);

    // The parapet lifts a little behind each pole.
    b.use(PALE);
    block(b, side, [u - 0.42, u + 0.42], [TOP - 0.4, TOP + 0.3], 0.26, {
      top: true,
      foot: true,
      back: -0.35,
    });
    b.use(METAL);
    b.sides = 6;
    b.cylinder(side.at(u, 0.5, 10.7), side.at(u, 0.5, 18.2), 0.08);
    b.sides = 8;
    b.use(DARK);

    for (const y of [10.9, 12.3])
      block(b, side, [u - 0.12, u + 0.12], [y, y + 0.16], 0.6, {
        top: true,
        foot: true,
      });
  }
}

/** The board out on the paving with the gallery's name. */
function board(b: ModelBuilder, side: Side) {
  const [U, OUT, HALF] = [36, 7.5, 1.05];
  const [low, high] = [-0.8, 4];
  b.use(DARK);
  block(b, side, [U - HALF, U + HALF], [low, high], OUT + 0.12, {
    top: true,
    back: OUT - 0.12,
  });
  panel(b, side, [U - HALF, U + HALF], [low, high], OUT - 0.12);
  b.use(METAL, 0x9a9a9a);

  for (const [i, text] of ["City", "Gallery", "Wellington"].entries())
    sign(b, text, side.at(U - 0.88, OUT + 0.125, 3.3 - i * 0.34), side.way, {
      size: 0.27,
      depth: 0.01,
    });
}

/** An end wall: its great window's left open. */
function end(b: ModelBuilder, side: Side, across: Span, up: Span) {
  b.use(STONE, 0x0a0a0a);
  pierced(b, side, [FOOT, WINGS], [[across, up]], 0.04);
  b.use(PALE);
  block(b, side, [0, side.length], [WINGS - 0.2, WINGS + 0.05], 0.14, {
    top: true,
    foot: true,
    back: -0.3,
  });
  const u = middleOf(across);

  for (const at of [u - 0.75, u + 0.75])
    pane(b, side, [at - 0.42, at + 0.42], [7.5, 9]);
  b.use(CUT);
  frame(
    b,
    side,
    [across[0] - 0.35, across[1] + 0.35],
    [up[0] - 0.05, up[1] + 0.35]
  );

  for (const corner of [0.32, side.length - 0.32])
    quoins(b, side, corner, [-0.4, 10.2]);
}

function create() {
  const b = new FlatLetters();
  // The block's wall leans out a little from one end to the other.
  const front = new Side([-33.32, 7.44], [16.42, 29.68]);

  stone(b, front);
  carving(b, front);
  entrance(b, front);
  board(b, front);
  end(b, new Side([17.6, 29.8], [25.4, 12.2]), [3.56, 7.32], [0.12, 5.22]);
  end(b, new Side([-25.3, -10.7], [-33.3, 7.4]), [11.98, 15.78], [-0.08, 5.02]);

  return { solid: b.build() };
}

export const cityGallery: Civic = {
  id: "city-gallery",
  name: "City Gallery Wellington",
  osm: 263452531,
  site: [1748826.4, 5427703.4, 3.6],
  create,
};
