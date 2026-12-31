import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { barges, type Gable, pitched, strip } from "./chapelParts";
import { scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { boarded, flat, footpath, overhead, upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, posts, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Two low shops at 17 and 19 Riddiford Street under one flat verandah. The
// Rice Bowl's has a round-topped parapet of roughcast, and behind that, over a
// little terrace, is the front of an older house: boards, two narrow windows,
// and a deep gable with an arch cut in it and lattice at its top.
//
// The council's block is behind, with its roofs. The fronts are off Alixun's
// photos on Panoramax (April 2025), and their sizes are from those and the
// council's aerial photos (2022).
//
// Guessed: how far back the house's front is under its gable, how the terrace
// is floored, the shopfronts, which are in the verandah's shade, and the burger
// bar's board.

const ROUGHCAST = 0x828282;
const PALE = 0xa0a0a0;
const WHITE = 0xc0c0c0;
const PEELED = 0xb4b4b4;
const PAINT = 0x868686;
const DARK = 0x484848;
const IRON = 0x868686;

const LINE: Place[] = [
  [-14.8, -5.9],
  [-12.6, 4.6],
];

/** Where the first shop ends and the second begins. */
const PARTY = 5.35;

/** They run on past the council's wall to meet the buildings each side. */
const START = -0.72;
const PAST = 0.3;

/** How far back the house's own front is from the street's. */
const SET = -2.95;

const VERANDAH: Span = [3.02, 3.5];

/** The roughcast shop's parapet, a flat arch between two short piers. */
function parapet(wall: Elevation) {
  const { b } = wall;
  const arch: Opening = { u: [0.5, 4.86], y: [4.4, 4.98], rise: 0.5 };
  const line = head(arch);

  b.use(ROUGHCAST);
  wall.skin([START, PARTY], [3.2, 4.42], 0, []);

  for (const [v, way] of [
    [0, 1],
    [-0.36, -1],
  ])
    wall.face(
      [[arch.u[0], 4.2] as const, ...line, [arch.u[1], 4.2] as const].map(
        ([u, y]) => [u, y, v] as const
      ),
      [0, 0, way]
    );
  b.use(PALE);
  wall.band(line, 0.1, 0.08, -0.4);

  for (const u of [
    [START, 0.5],
    [4.86, PARTY],
  ] satisfies Span[]) {
    b.use(ROUGHCAST);
    upstand(wall, u, [4.2, 4.62], 0.03, -0.38);
    b.use(PALE);
    wall.block([u[0], u[1]], [4.62, 4.72], 0.1, -0.42);
  }

  b.use(shade(ROUGHCAST, 0.86));
  wall.block([START, PARTY], [3.86, 3.96], 0.07);
}

/** The plain shop's: a white cornice in steps over a bare wall. */
function cornice(wall: Elevation) {
  const { b, length } = wall;
  const all: Span = [PARTY, length + PAST];
  b.use(PALE);
  wall.skin(all, [3.2, 4.72], 0, []);
  b.use(WHITE);
  wall.moulding(all, [
    [0, 4.62],
    [0.09, 4.66],
    [0.09, 4.8],
    [0.16, 4.84],
    [0.16, 5.12],
    [0.3, 5.16],
    [0.3, 5.26],
    [-0.36, 5.28],
    [-0.36, 4.9],
  ]);
}

/** The old house's front, over the terrace behind the parapet. */
function house(b: ModelBuilder, wall: Elevation, glass: PaneBuilder) {
  const front = new Elevation(b, wall.place(0.14, SET), wall.place(4.94, SET));
  const middle = front.length / 2;

  const gable: Gable = {
    middle,
    top: 8.33,
    pitch: 0.64,
    reach: 2.66,
    out: 0.62,
  };

  const eave = gable.top - gable.reach * gable.pitch;
  const all: Span = [0, front.length];

  boarded(front, glass, all, [4, 6.62], {
    holes: [-0.86, 0.86].map((du) => ({
      u: around(middle + du, 0.33),
      y: [5.02, 6.24],
      rise: 0.07,
    })),
    paint: WHITE,
    frame: 0x6a6a6a,
    trim: PAINT,
    wide: 0.16,
    every: 0.22,
    seed: 17,
  });

  // The wall goes on up in the shade of the arch.
  b.use(shade(PAINT, 0.8));
  sheet(
    front,
    [
      [0.02, 6.62],
      [front.length - 0.02, 6.62],
      [middle, 6.62 + (middle - 0.02) * gable.pitch],
    ],
    0
  );
  b.use(PAINT);
  front.block([0, 0.14], [4, 6.6], 0.05, 0, "upright");
  front.block(
    [front.length - 0.14, front.length],
    [4, 6.6],
    0.05,
    0,
    "upright"
  );

  // A frieze of carved drops over the windows.
  b.use(WHITE);
  front.block([0.3, front.length - 0.3], [6.62, 6.7], 0.14);
  front.row([0.32, front.length - 0.32], [6.42, 6.62], 0.1, 0.17, 0.1);

  // The gable's face, from the arch's line up to the roof's.
  const half = 2.02;

  const arch = head({
    u: around(middle, half),
    y: [6.2, 7.22],
    rise: 1.1,
  });

  const under = (u: number) =>
    gable.top - Math.abs(u - middle) * gable.pitch - 0.1;

  b.use(PAINT);

  for (let i = 1; i < arch.length; i++) {
    const [p, q] = [arch[i - 1], arch[i]];
    sheet(front, [p, q, [q[0], under(q[0])], [p[0], under(p[0])]], 0.56);
    b.use(shade(PAINT, 0.72));
    front.face(
      [
        [p[0], p[1], 0.56],
        [q[0], q[1], 0.56],
        [q[0], q[1], 0.42],
        [p[0], p[1], 0.42],
      ],
      [middle - (p[0] + q[0]) / 2, 6 - (p[1] + q[1]) / 2, 0]
    );
    b.use(PAINT);
  }

  for (const side of [-1, 1]) {
    // What's outside the arch, its little white blocks, and the brackets.
    const [near, far] = [middle + side * half, middle + side * 2.56];
    sheet(
      front,
      [
        [near, eave - 0.32],
        [far, eave - 0.32],
        [far, under(far)],
        [near, under(near)],
      ],
      0.56
    );
    b.use(WHITE);
    front.block(
      around(middle + side * 2.36, 0.13),
      [eave - 0.36, eave - 0.02],
      0.66,
      0.4
    );
    b.use(DARK);
    scroll(front, middle + side * 2.3, [5.55, eave - 0.34], 0.06, 0.6);
    b.use(PAINT);
  }

  // The lattice in the top of it.
  const [low, top] = [7.42, 7.98];
  const wide = (top - low) / gable.pitch;
  b.use(0x565656);
  sheet(
    front,
    [
      [middle - wide, low],
      [middle + wide, low],
      [middle, top],
    ],
    0.565
  );
  b.use(WHITE);
  const along = 0.17;

  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      // A slat from the foot, up and across until it meets the far slope.
      const from = middle - side * (wide - 0.12 - i * along * 1.1);
      const rise = (0.64 * (wide + side * (middle - from))) / 1.64 - 0.02;

      if (rise < 0.06) continue;
      const tip: Span = [from + side * rise, low + rise];
      sheet(
        front,
        [
          [from - 0.022, low],
          [from + 0.022, low],
          [tip[0] + 0.022, tip[1]],
          [tip[0] - 0.022, tip[1]],
        ],
        0.572
      );
    }

  front.block(around(middle, wide + 0.1), [low - 0.1, low], 0.6, 0.54);

  barges(front, gable, { wide: 0.2, paint: PAINT, edge: 0x5c5c5c });
  pitched(front, gable, -0.75, {
    paint: IRON,
    line: shade(IRON, 0.82),
    under: 0x565656,
    ribs: 0.3,
  });

  // The terrace between the house and the parapet.
  b.use(0x606060);
  wall.face(
    [
      [0, 4, -0.3],
      [PARTY, 4, -0.3],
      [PARTY, 4, SET],
      [0, 4, SET],
    ],
    [0, 1, 0]
  );
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  shopRow(
    wall,
    glass,
    [
      { u: [0.3, 1.5], across: 1 },
      { u: [1.95, 2.85], door: true, across: 1 },
      { u: [2.95, 5], across: 3, show: "tables" },
    ],
    {
      foot: footpath,
      top: 2.5,
      up: 3.22,
      tone: 0x808080,
      frame: 0x454545,
      riser: 0.65,
      seed: 271,
      along: [START, PARTY],
    }
  );
  b.use(0x4a4a4a);
  strip(wall, [2.9, 5.05], [2.55, 3.05], 0.012);
  b.use(0x3e3e3e, 0x080808);
  wall.block([0.4, 5], [2.6, 3], 0.05);

  shopRow(
    wall,
    glass,
    [
      { u: [6.6, 7.7], dark: true },
      { u: [8.6, 10.2], across: 1, show: "nothing" },
    ],
    {
      foot: footpath,
      top: 2.5,
      up: 3.22,
      tone: 0x525252,
      frame: 0x6e6e6e,
      riser: 0.6,
      seed: 277,
      along: [PARTY, length + PAST],
    }
  );

  flat(wall, [START, length + PAST], {
    edge: VERANDAH,
    reach: 2.8,
    board: PEELED,
  });
  b.use(DARK);
  wall.block([START, length - 1.7], [3.5, 3.66], 2.9, 2.7);
  wall.block(
    [length - 1.68, length + PAST],
    [VERANDAH[0] - 0.02, 3.66],
    2.92,
    2.7
  );
  b.use(0x5a5a5a);
  posts(wall, [0.2, 3.7, 7.2, length - 0.2], 2.7, footpath, 3.14, 0.045);
  lamps(wall, [0.4, length - 0.4], 3.12, 1.4, 2.6);
  returns(wall, ROUGHCAST, [-1, 4.4]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  parapet(wall);
  cornice(wall);
  house(b, wall, glass);
  street(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const riceBowl: Civic = {
  id: "rice-bowl",
  name: "17 to 19 Riddiford Street",
  osm: 522783932,
  site: [1748865.9, 5425562.7, 17.4],
  gone: [
    { outline: overhead(LINE), high: 3.9 },
    // The front of the terrace's back, which stands out past the gable.
    {
      outline: [
        [-14.9, -6.3],
        [-12.7, -6.7],
        [-11.75, -1.6],
        [-13.8, -0.55],
      ],
      high: 7,
    },
  ],
  create,
};
