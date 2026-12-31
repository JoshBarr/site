import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import { rod } from "./majesticCentre";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// The university's overbridge across Kelburn Parade, from the Kirk Building's
// third floor to the Murphy Building: a glazed room between two white steel
// trusses, eight metres over the road, with a barrel of skylight along its
// roof. The council has it as solid down to the ground, with the road running
// into it: that's left out, and all of it made here.
//
// Where it goes, how wide it is and its two round columns are the council's.
// The panels of the truss, which way each brace leans and the skylight's ribs
// were measured off their aerial photos (2022 and 2025). How high it is comes
// from a photo up the street of February 2026, worked out from the towers in
// it. The ribbed underside with its cranked beams, the concrete beam between
// the columns, the stair hung beneath, the aerials on the columns and the
// ceiling inside are from others of May 2026, all Panamitsu's on Wikimedia
// Commons.
//
// Guessed: how far the stair reaches back under the Murphy Building, the
// inside past its floor, ceiling and rails, and how many of its lights are lit.

const STEEL = 0x989898;
const MULLION = 0xb8b8b8;
const DECK = 0x646464;
const BEAM = 0x868686;
const CONCRETE = 0x727272;
const ROOF = 0x545454;
const EDGE = 0xa0a0a0;
const FLOOR = 0x484848;
const TIMBER = 0x6c6c6c;
const RAIL = 0x9a9a9a;
const BRICK = 0x5c5c5c;
const AERIAL = 0xb4b4b4;

const GLASS: Look = { tone: 0.06, day: 0.4, night: 0.08, mesh: 0 };

/** Along it from Murphy to Kirk, and across it to the south. */
const { at, block, deck, outline, side } = axes(114.1);

/** Where the truss begins, by Murphy, and how long each of its panels is. */
const FIRST = -6.67;
const PANEL = 2.57;
const PANELS = 10;
const node = (i: number) => FIRST + PANEL * i;

const KIRK = node(PANELS);
const MURPHY = -9.6;

/** The two trusses' middles, and the glass inside them. */
const SOUTH = 5.35;
const NORTH = -3.05;
const PANES: Span = [NORTH + 0.42, SOUTH - 0.42];

const UNDER = 11.02;
const FOOT = 11.42;
const HEAD = 14.08;

/** The columns stand just outside the trusses, two panels along. */
const COLUMN = node(2);

const COLUMNS: { v: number; ground: number }[] = [
  { v: 5.84, ground: 0.6 },
  { v: -3.76, ground: -1 },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function trusses(b: ModelBuilder) {
  for (const v of [SOUTH, NORTH]) {
    b.use(STEEL);

    for (const y of [FOOT, HEAD])
      block(b, [FIRST - 0.1, KIRK], [v - 0.1, v + 0.1], [y - 0.13, y + 0.13]);

    for (let i = 0; i <= PANELS; i++)
      rod(b, at(node(i), v, FOOT), at(node(i), v, HEAD), 0.09);

    // They lean down to the columns' side at each end, and in at the middle.
    for (let i = 0; i < PANELS; i++) {
      const falls = i > 1 && i < 6;

      rod(
        b,
        at(node(i), v, falls ? HEAD : FOOT),
        at(node(i + 1), v, falls ? FOOT : HEAD),
        0.055
      );
    }
  }
}

/** The ribbed underside, which curls up at its edges, and what holds it. */
function underside(b: ModelBuilder) {
  const [north, south] = PANES;

  const line: Span[] = [
    [north - 0.05, FOOT + 0.12],
    [north, UNDER + 0.16],
    [north + 0.24, UNDER],
    [south - 0.24, UNDER],
    [south, UNDER + 0.16],
    [south + 0.05, FOOT + 0.12],
  ];

  b.use(DECK);
  b.loft([MURPHY, KIRK].map((u) => line.map(([v, y]) => at(u, v, y))));

  // Its beams go under it, and up to the trusses past it.
  b.use(BEAM);

  const bent: Span[] = [
    [NORTH, FOOT - 0.05],
    [north + 0.2, UNDER - 0.08],
    [south - 0.2, UNDER - 0.08],
    [SOUTH, FOOT - 0.05],
  ];

  for (let i = 0; i <= PANELS; i++) {
    const u = node(i);

    b.loft(
      bent.map(([v, y]): Vec[] => [
        at(u - 0.07, v, y - 0.09),
        at(u + 0.07, v, y - 0.09),
        at(u + 0.07, v, y + 0.09),
        at(u - 0.07, v, y + 0.09),
      ])
    );
  }

  // Two lamps over the road, and one by the car park.
  for (const [u, v] of [
    [COLUMN + 1.2, 2.6],
    [8.6, 0.8],
    [15.2, 0.8],
  ]) {
    b.use(0x5c5c5c);
    block(b, [u - 0.3, u + 0.3], [v - 0.14, v + 0.14], [UNDER - 0.12, UNDER]);
    b.use(0x808080, 0xe0e0e0);

    deck(b, [u - 0.24, u + 0.24], [v - 0.1, v + 0.1], UNDER - 0.125, false);
  }
}

function columns(b: ModelBuilder) {
  b.sides = 12;

  for (const { v, ground } of COLUMNS) {
    b.use(CONCRETE);
    b.cylinder(at(COLUMN, v, ground), at(COLUMN, v, 15.1), 0.5);
    b.cylinder(at(COLUMN, v, 9.7), at(COLUMN, v, 10.8), 0.58);
    b.use(BEAM);

    for (const y of [13.5, 14.7])
      b.cylinder(at(COLUMN, v, y), at(COLUMN, v, y + 0.16), 0.53);
  }

  b.sides = 8;
  b.use(CONCRETE);

  block(
    b,
    [COLUMN - 0.32, COLUMN + 0.32],
    [COLUMNS[1].v, COLUMNS[0].v],
    [9.95, UNDER - 0.16]
  );

  // The phone aerials strapped to their tops, and a pipe down each.
  for (const { v, ground } of COLUMNS) {
    const out = v > 0 ? 1 : -1;

    b.use(AERIAL);

    for (const [du, dv, foot, head] of [
      [0.62, 0.3, 14, 16.1],
      [-0.55, 0.42, 14.3, 15.9],
    ])
      block(
        b,
        [COLUMN + du - 0.15, COLUMN + du + 0.15],
        [v + out * dv - 0.07, v + out * dv + 0.07],
        [foot, head]
      );

    b.use(RAIL);
    rod(b, at(COLUMN - 0.62, v, ground), at(COLUMN - 0.62, v, HEAD), 0.06);
  }
}

function roof(b: ModelBuilder) {
  const [v, w] = [NORTH - 0.12, SOUTH + 0.12];

  b.use(EDGE);
  block(b, [MURPHY, KIRK], [v, w], [HEAD + 0.13, HEAD + 0.28]);
  b.use(ROOF);
  deck(b, [MURPHY, KIRK], [v + 0.35, w - 0.35], HEAD + 0.3);

  // The fans' hoods on it.
  b.use(EDGE);

  for (const [u, across] of [
    [6.9, 4.1],
    [7.3, -1.4],
  ])
    block(
      b,
      [u - 0.35, u + 0.35],
      [across - 0.35, across + 0.35],
      [HEAD + 0.3, HEAD + 0.65]
    );
}

const VAULT: Span = [-1, 16.1];
const RIBS = 17;

/** The skylight: a barrel of glass on white hoops. */
function skylight(b: ModelBuilder) {
  const arc = (radius: number, steps = 6) =>
    Array.from({ length: steps + 1 }, (_, i): Span => {
      const angle = (Math.PI * i) / steps;

      return [
        1.32 - Math.cos(angle) * radius,
        HEAD + 0.28 + Math.sin(angle) * radius,
      ];
    });

  const strip = (from: number, to: number, line: Span[]) => {
    for (let i = 1; i < line.length; i++) {
      const [[v, y], [w, z]] = [line[i - 1], line[i]];

      b.quad(
        at((from + to) / 2, 1.32, HEAD),
        at(from, v, y),
        at(to, v, y),
        at(to, w, z),
        at(from, w, z)
      );
    }
  };

  const [l, r] = VAULT;
  b.use(0x5e5e5e, 0x3a3a3a);
  strip(l, r, arc(0.86));

  for (const [u, inner] of [
    [l, 1],
    [r, -1],
  ])
    b.polygon(
      at(u + inner, 1.32, HEAD + 0.5),
      arc(0.86).map(([v, y]) => at(u, v, y))
    );

  b.use(MULLION);

  for (let i = 0; i <= RIBS; i++) {
    const u = lerp(l + 0.04, r - 0.04, i / RIBS);
    strip(u - 0.04, u + 0.04, arc(0.9));
  }
}

/** One side's glass, with a bar between each two panes. */
function glazed(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Elevation,
  bars: number[]
) {
  const [l, r] = [bars[0], bars[bars.length - 1]];

  for (let i = 1; i < bars.length; i++) {
    const [p, q] = straight(
      wall.place(bars[i - 1], 0),
      wall.place(bars[i], 0),
      1
    );

    glass.bay(p, q, {
      bay: i,
      off: 0,
      foot: [FOOT + 0.12, FOOT + 0.12],
      head: [HEAD - 0.1, HEAD - 0.1],
      lookAt: GLASS,
    });
  }

  b.use(MULLION);

  for (const u of bars.slice(1, -1))
    wall.block([u - 0.035, u + 0.035], [FOOT, HEAD], 0.05, 0, "upright");

  wall.block([l, r], [FOOT + 0.05, FOOT + 0.17], 0.06);
}

/** Inside: a carpet, a timber ceiling with two lines of lamps, and rails. */
function room(b: ModelBuilder) {
  const [north, south] = PANES;
  const [low, high] = [FOOT + 0.13, HEAD - 0.12];

  b.use(FLOOR, 0x161616);
  deck(b, [MURPHY, KIRK], [north, south], low);
  b.use(TIMBER, 0x2c2c2c);
  deck(b, [MURPHY, KIRK], [north, south], high, false);
  b.use(0x808080, 0xffffff);

  for (const v of [-0.6, 3.1])
    for (let i = 0; i < 6; i++)
      deck(
        b,
        [-5 + i * 4, -2.6 + i * 4],
        [v - 0.05, v + 0.05],
        high - 0.02,
        false
      );

  b.use(RAIL);

  for (const v of [north + 0.14, south - 0.14])
    rod(b, at(MURPHY, v, low + 1), at(KIRK, v, low + 1), 0.03);

  // A timber wall between the way through and the stair down.
  b.use(TIMBER, 0x222222);
  block(b, [MURPHY, node(0.9)], [0.95, 1.05], [low, low + 1.15]);
  // Kirk's own wall at the far end, with the way in.
  b.use(0x949494, 0x303030);
  block(b, [KIRK - 0.12, KIRK - 0.02], [north, south], [low, high]);
  b.use(0x404040, 0x242424);
  block(b, [KIRK - 0.16, KIRK - 0.1], [-1.2, 3.4], [low, high - 0.35]);
}

/** Down from it to the Murphy Building's third floor, in a box beneath. */
function stair(b: ModelBuilder) {
  const [north, south] = [PANES[0], 1.05];
  const [top, foot] = [node(1), node(0) - 1.4];
  const [high, low] = [UNDER + 0.05, 8.55];

  b.use(DECK);

  b.loft(
    [north, south].map((v) => [
      at(top, v, high),
      at(foot, v, high),
      at(MURPHY, v, high),
      at(MURPHY, v, low),
      at(foot, v, low),
    ])
  );

  b.use(BEAM);

  for (const v of [north, south])
    rod(b, at(top, v, high - 0.06), at(foot, v, low), 0.09);

  // The lobby at its foot has tall panes in dark red frames, to the south.
  b.use(BRICK);
  block(b, [MURPHY, foot - 0.02], [south, south + 0.06], [low, UNDER]);
  b.use(0x3a3a3a, 0x282828);
  block(
    b,
    [MURPHY + 0.1, foot - 0.1],
    [south, south + 0.09],
    [low + 0.2, UNDER - 0.12]
  );
  b.use(BRICK);

  for (const u of [MURPHY + 0.55, MURPHY + 1.05])
    block(b, [u - 0.04, u + 0.04], [south, south + 0.12], [low, UNDER]);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  trusses(b);
  underside(b);
  columns(b);
  roof(b);
  skylight(b);
  room(b);
  stair(b);

  // A pane between each post and the middle of its panel, and four by Murphy.
  const bars = [
    ...Array.from({ length: 2 }, (_, i) => (i * (FIRST - MURPHY)) / 2),
    ...Array.from(
      { length: PANELS * 2 + 1 },
      (_, i) => FIRST - MURPHY + (i * PANEL) / 2
    ),
  ];

  const whole = KIRK - MURPHY;

  const south: Place[] = [
    [MURPHY, PANES[1]],
    [KIRK, PANES[1]],
  ];

  const north: Place[] = [
    [KIRK, PANES[0]],
    [MURPHY, PANES[0]],
  ];

  glazed(b, glass, side(b, south[0], south[1]), bars);

  glazed(
    b,
    glass,
    side(b, north[0], north[1]),
    bars.map((u) => whole - u).toReversed()
  );

  return { solid: b.build(), glass: glass.build() };
}

export const kelburnOverbridge: Civic = {
  id: "kelburn-overbridge",
  name: "Overbridge, Kelburn Parade",
  osm: 179080388,
  site: [1748041.2, 5427713.7, 89.6],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-8.7, -4.6],
        [19.9, -4.6],
        [19.9, 6.6],
        [-8.7, 6.6],
      ]),
      high: 17,
    },
  ],
  create: build,
};
