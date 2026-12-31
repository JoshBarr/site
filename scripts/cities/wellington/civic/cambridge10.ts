import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { doors } from "./blairParts";
import type { Elevation, Opening, Span } from "./elevation";
import { shopWindow } from "./ghuzneeParts";
import { sashed } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { DOWN, leads, ribs } from "./wakefieldParts";
import { frontage, hangingSign, ledge } from "./warehouseParts";

// Jones and Company's old warehouse, 10 Cambridge Terrace: brick painted
// nearly black, eight sashes in pairs between flat pilasters, a red roller
// door and two wide shop windows. A glass storey has been added on top, behind
// white bars, with a room at its left end that stands out over the street in a
// white frame.
//
// The council's block has the walls and roof, but that room as a column down
// to the ground, which is left out and built again here. The front was
// measured off an agent's photos (listed in 2026) and the council's from the
// air (2022).
//
// Guessed: how far things stand out, what's behind the glass, and the sides of
// the room on top. In life the glass storey is set back a metre or two, but
// the block has it in line with the wall. The firms' and the shop's boards are
// blank.

const BLACK = 0x444444;
const PIER = 0x484848;
const LEDGE = 0x4e4e4e;
const DARK = 0x3a3a3a;
const WHITE = 0xbcbcbc;
const PALE = 0xb0b0b0;
const RED = 0x626262;
const RED_EDGE = 0x545454;
const SILVER = 0x9c9c9c;

const GLASS = 0.09;
const FACE = 0.3;
const OUT = 0.46;

const SPAN: Span = [-0.62, 17.6];

const PILASTERS: readonly Span[] = [
  [-0.62, 0.28],
  [4.4, 4.98],
  [8.55, 9.06],
  [12.5, 13.12],
  [16.84, 17.6],
];

const SASHES = [1.6, 3.4, 5.92, 7.62, 9.92, 11.6, 13.98, 15.68];

/** The room on top that stands out, and its front, m from the wall. */
const ROOM: Span = [0.36, 4.52];
const ROOM_Y: Span = [7.5, 13.08];
const ROOM_OUT = 1.05;
const ROOM_BACK = -2.75;

export const cambridge10: Civic = {
  id: "cambridge-10",
  name: "Jones and Company’s Warehouse",
  osm: 919975843,
  site: [1749346.7, 5427123.3, 2.8],
  instead: "glass",
  gone: [
    {
      outline: [
        [9.07, 10.79],
        [10.94, 6.59],
        [7.56, 5.08],
        [5.69, 9.28],
      ],
      high: 13.4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = frontage(b, [8.24, 10.55], [0.408, -0.913], 17.9);

    streetFloor(wall, glass);
    firstFloor(wall, glass);
    topFloor(wall, glass);
    room(wall, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

function streetFloor(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const roller: Opening = { u: [0.36, 3.56], y: [-0.62, 3.2] };
  const side: Opening = { u: [5.0, 5.8], y: [-0.5, 1.95] };
  const wide: Opening = { u: [5.9, 10.92], y: [-0.36, 2.72] };
  const tall: Opening = { u: [11.98, 14.86], y: [-0.36, 3.26] };
  const way: Opening = { u: [15.92, 16.84], y: [-0.62, 3.1] };

  b.use(BLACK);
  wall.skin(SPAN, [DOWN, 3.5], FACE, [roller, side, wide, tall, way], 0.03);

  // The roller door, and the louvres over it.
  const split = 1.96;
  b.use(RED);
  patch(wall, roller.u, [roller.y[0], split], GLASS);
  b.use(RED_EDGE);

  for (let y = roller.y[0] + 0.12; y < split; y += 0.15)
    patch(wall, roller.u, [y, y + 0.035], GLASS + 0.006);
  b.use(DARK);
  patch(wall, roller.u, [split, roller.y[1]], GLASS);
  b.use(LEDGE);
  ribs(wall, roller.u, [split + 0.04, roller.y[1]], 9, GLASS + 0.07, GLASS);

  // The shop: a door under a small canopy, and two wide windows.
  doors(wall, glass, side, {
    v: GLASS,
    paint: SILVER,
    leaves: 1,
    kick: 0.16,
    seed: 301,
  });
  b.use(PALE);
  wall.block([4.72, 5.86], [1.98, 2.5], FACE + 0.55, FACE);
  shopWindow(wall, glass, wide, {
    v: GLASS,
    frame: WHITE,
    across: 4,
    thick: 0.045,
    show: "goods",
    seed: 307,
  });
  b.use(WHITE);

  for (const y of [1.95, 1.2, 0.45])
    bar(wall, wide.u, around(y, 0.045), GLASS + 0.09, GLASS);
  shopWindow(wall, glass, tall, {
    v: GLASS,
    frame: WHITE,
    across: 1,
    thick: 0.07,
    show: "goods",
    seed: 311,
  });
  patch(wall, tall.u, around(2.5, 0.04), GLASS + 0.034);
  patch(wall, around(13.82, 0.035), tall.y, GLASS + 0.036);

  // Number 10's own way in, under a thin red canopy.
  doors(
    wall,
    glass,
    { u: way.u, y: [way.y[0], way.y[1]] },
    {
      v: GLASS,
      paint: DARK,
      leaves: 1,
      kick: 0.12,
      over: 0.95,
      show: "nothing",
      seed: 317,
    }
  );
  b.use(RED);
  wall.block([15.3, 17.5], [2.16, 2.22], FACE + 0.75, FACE);
  wall.letters("10", [15.62, 1.5, OUT + 0.012], 0.42, {
    flat: true,
    weight: 0.2,
  });

  for (const [l, r] of [
    [-0.62, 0.28],
    [3.6, 4.7],
    [11.0, 11.92],
    [14.92, 15.9],
    [16.86, 17.6],
  ] satisfies Span[]) {
    b.use(PIER);
    wall.block([l, r], [DOWN, 3.36], OUT, 0.2, "upright");
    b.use(LEDGE);
    wall.block([l - 0.06, r + 0.06], [DOWN, 0.15], OUT + 0.09, FACE);
    wall.block([l - 0.05, r + 0.05], [3.14, 3.34], OUT + 0.08, FACE);
  }

  // The shop's boards: one over its window, one that hangs by the pier.
  b.use(PALE);
  wall.block([7.0, 8.68], [2.86, 3.3], FACE + 0.1, FACE);
  hangingSign(wall, [11.46, 2.42], {
    from: OUT + 0.08,
    wide: 0.62,
    tall: 0.72,
    board: PALE,
  });

  b.use(LEDGE);
  ledge(wall, SPAN, [3.34, 3.72], FACE + 0.46, 0.05);
}

function firstFloor(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = SASHES.map((u): Opening => ({
    u: around(u, 0.52),
    y: [4.34, 5.92],
  }));

  b.use(BLACK);
  wall.skin(SPAN, [3.5, 8.36], FACE, holes, 0.03);
  ends(wall, SPAN, [DOWN, 8.4], FACE, 0);

  for (const [i, hole] of holes.entries()) {
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: DARK,
      meet: 0.5,
      frame: 0.05,
      lit: 0.4,
    });

    // A blind behind each, drawn down some of the way.
    b.use(0x747474, 0x161616);
    patch(
      wall,
      hole.u,
      [hole.y[0] + 0.25 + 0.5 * ((i * 0.37) % 1), hole.y[1]],
      GLASS - 0.045
    );
  }

  for (const [l, r] of PILASTERS) {
    b.use(PIER);
    wall.block([l, r], [3.66, 6.2], OUT, 0.2, "upright");
    wall.block([l + 0.02, r - 0.02], [6.6, 8.32], OUT - 0.04, 0.2, "upright");
    b.use(LEDGE);
    wall.block([l - 0.05, r + 0.05], [3.7, 3.98], OUT + 0.06, FACE);
    wall.block([l - 0.05, r + 0.05], [6.08, 6.24], OUT + 0.06, FACE);
    wall.block([l - 0.04, r + 0.04], [6.62, 6.82], OUT + 0.03, FACE);
  }

  b.use(LEDGE);

  for (let i = 1; i < PILASTERS.length; i++)
    ledge(
      wall,
      [PILASTERS[i - 1][1], PILASTERS[i][0]],
      [4.14, 4.32],
      FACE + 0.11,
      FACE,
      false
    );
  ledge(wall, SPAN, [6.2, 6.66], FACE + 0.56, 0.05);
  ledge(wall, SPAN, [8.28, 8.56], FACE + 0.3, -0.1);

  // A firm's board, blank, a lit box with a lip along its foot.
  b.use(WHITE, 0x101010);
  wall.block([5.84, 11.64], [7.12, 8.06], FACE + 0.24, FACE);
  b.use(PALE);
  wall.block([5.82, 11.66], [7.0, 7.16], FACE + 0.36, FACE);
}

/** The glass storey: its panes in a row, and white bars before them. */
function topFloor(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const span: Span = [4.52, 16.9];
  const parts = 5;
  const wide = (span[1] - span[0]) / parts;

  for (let i = 0; i < parts; i++) {
    const hole: Opening = {
      u: [span[0] + wide * i, span[0] + wide * (i + 1)],
      y: [8.62, 12.44],
    };

    wall.glaze(glass, hole, {
      v: 0.12,
      across: 1,
      lit: 0.7,
      glow: 0x78,
      seed: 331 + i * 7,
    });

    // Curtains drawn part of the way, and a blind along the top.
    b.use(0xb4b4b4, 0x2c2c2c);

    for (const [from, to] of [
      [0.04, 0.24 + 0.1 * (i % 3)],
      [0.92 - 0.12 * (i % 2), 0.97],
    ])
      patch(
        wall,
        [hole.u[0] + wide * from, hole.u[0] + wide * to],
        [8.66, 11.3],
        0.075
      );
    b.use(0x9c9c9c, 0x242424);
    patch(wall, hole.u, [11.3, 12.44], 0.078);
  }

  b.use(SILVER);
  leads(
    wall,
    { u: span, y: [8.62, 12.44] },
    {
      v: 0.15,
      up: Array.from({ length: parts - 1 }, (_, i) => (i + 1) / parts),
      across: [[9.2]],
      wide: 0.06,
    }
  );
  b.use(WHITE);

  for (const y of [9.75, 10.62, 11.5])
    wall.block(span, around(y, 0.045), 0.5, 0.42);
  wall.block([span[0], span[1] + 0.1], [12.38, 12.6], 0.6, -0.2);

  for (let i = 0; i <= parts; i++)
    wall.block(
      around(span[0] + wide * i, 0.03),
      [8.5, 12.4],
      0.42,
      0.12,
      "upright"
    );
  wall.block([span[1] - 0.02, span[1] + 0.1], [8.4, 12.5], 0.3, -0.2);
}

/** The room that stands out over the street, in a deep white frame. */
function room(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = ROOM;
  const [low, high] = ROOM_Y;
  const edge = 0.36;

  const pane: Opening = {
    u: [l + edge, r - edge],
    y: [low + edge, high - edge],
  };

  b.use(WHITE);
  wall.block(ROOM, ROOM_Y, ROOM_OUT - 0.32, ROOM_BACK);
  wall.skin(ROOM, ROOM_Y, ROOM_OUT, [pane], ROOM_OUT - 0.32);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, low, ROOM_OUT - 0.33],
        [u, low, ROOM_OUT],
        [u, high, ROOM_OUT],
        [u, high, ROOM_OUT - 0.33],
      ],
      [side, 0, 0]
    );

  for (const [y, facing] of [
    [low, -1],
    [high, 1],
  ])
    wall.face(
      [
        [l, y, ROOM_OUT - 0.33],
        [r, y, ROOM_OUT - 0.33],
        [r, y, ROOM_OUT],
        [l, y, ROOM_OUT],
      ],
      [0, facing, 0]
    );

  // Its back, over the roof, and a grey roof of its own.
  wall.face(
    [
      [l, low, ROOM_BACK],
      [r, low, ROOM_BACK],
      [r, high, ROOM_BACK],
      [l, high, ROOM_BACK],
    ],
    [0, 0, -1]
  );
  b.use(0x747474);
  wall.face(
    [
      [l + 0.12, high + 0.03, ROOM_BACK + 0.12],
      [r - 0.12, high + 0.03, ROOM_BACK + 0.12],
      [r - 0.12, high + 0.03, ROOM_OUT - 0.12],
      [l + 0.12, high + 0.03, ROOM_OUT - 0.12],
    ],
    [0, 1, 0]
  );

  wall.glaze(glass, pane, {
    v: ROOM_OUT - 0.24,
    across: 1,
    lit: 1,
    glow: 0x70,
    seed: 353,
  });
  b.use(PALE);
  leads(wall, pane, {
    v: ROOM_OUT - 0.2,
    up: [0.27],
    across: [[9.42]],
    wide: 0.07,
  });
}
