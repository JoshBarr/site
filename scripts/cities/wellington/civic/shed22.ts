import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Shed 22 on Taranaki Street Wharf, the Harbour Board's brick store of 1921
// that became Mac's brewery and bar: round-headed windows between brick piers,
// under a plain grey parapet. From photos on Wikimedia Commons of its wharf side
// and both streets, taken between 2012 and 2024, and set out with the council's
// aerial photos of 2022. Its square windows and doors were read off those. The
// signs are as the last photos have them. How far each part stands out is a
// guess, and so are the far ends of Cable Street, behind the cars.

const BRICK = 0x595959;
const RING = 0x646464;
const LEDGE = 0x6c6c6c;
const PARAPET = 0x727272;
const LAP = 0x686868;
const STONE = 0xa6a6a6;
const WHITE = 0xb6b6b6;
const TIN = 0x9c9c9c;
const BOARD = 0x848484;
const DARK = 0x404040;

const WALL = 0.13;
const PIER = 0.38;
const FOOT = -0.7;

const EAVES = 10.35;
const TOP = 13.66;
const SPRING = 8.12;
const RADIUS = 1.6;

const panel = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A rod from the wall to an awning, three-sided. */
function rod(b: ModelBuilder, from: Vec, to: Vec) {
  const ring = ([x, y, z]: Vec): Vec[] =>
    [0, 1, 2].map((i): Vec => {
      const angle = (i / 3) * Math.PI * 2;

      return [x + Math.cos(angle) * 0.045, y, z + Math.sin(angle) * 0.045];
    });

  b.loft([ring(from), ring(to)], { caps: false });
}

interface Side {
  e: Elevation;
  arches: number[];
  piers: number[];
  /** Square openings, their glass and doors read off the photos. */
  openings: Opening[];
  /** Whether its left and right ends turn a corner. */
  turns: readonly [left: boolean, right: boolean];
}

/** A half-round window: brick round it, a keystone, and three lights in it. */
function arch(e: Elevation, glass: PaneBuilder, u: number) {
  const opening: Opening = {
    u: [u - RADIUS, u + RADIUS],
    y: [SPRING, SPRING + RADIUS],
    rise: RADIUS,
  };

  const inner: Opening = {
    u: [u - RADIUS + 0.12, u + RADIUS - 0.12],
    y: [SPRING, SPRING + RADIUS - 0.12],
    rise: RADIUS - 0.12,
  };

  e.b.use(RING);
  e.band(head(opening), 0.56, WALL + 0.05, WALL, false);

  e.b.use(WHITE);
  e.band(head(inner), 0.12, 0.12, 0.06, false);
  panel(e, [u - RADIUS, u + RADIUS], [SPRING, SPRING + 0.12], 0.11);

  for (const side of [-1, 1])
    panel(
      e,
      [u + side * 0.55 - 0.09, u + side * 0.55 + 0.09],
      [SPRING, SPRING + 1.42],
      0.11
    );

  e.block([u - 1.75, u + 1.75], [SPRING - 0.16, SPRING], WALL + 0.24);

  e.b.use(STONE);
  e.shape(
    [
      [u - 0.18, 9.72],
      [u + 0.18, 9.72],
      [u + 0.28, EAVES],
      [u - 0.28, EAVES],
    ],
    WALL + 0.16,
    WALL
  );

  e.glaze(glass, opening, { v: 0.09, across: 6, rise: 0.75, lit: 0.5 });
}

/** White frames in a square window: its edge, and two posts between lights. */
function frame(e: Elevation, { u: [l, r], y: [low, high] }: Opening) {
  const third = (r - l) / 3;

  e.b.use(WHITE);

  for (const u of [l, l + third - 0.07, r - third - 0.07, r - 0.14])
    panel(e, [u, u + 0.14], [low, high], 0.08);

  panel(e, [l, r], [low, low + 0.12], 0.085);
  panel(e, [l, r], [high - 0.12, high], 0.085);
}

/** The parapet's lapped boards, each a little over the one below. */
function parapet({ e, turns }: Side) {
  const [l, r] = [turns[0] ? -0.17 : 0, e.length + (turns[1] ? 0.17 : 0)];
  const lap = (TOP - 0.18 - EAVES) / 5;

  e.b.use(LAP);
  e.moulding(
    [l, r],
    [
      [0, EAVES],
      [0.2, EAVES],
    ],
    false
  );

  e.b.use(PARAPET);

  for (let i = 0; i < 5; i++)
    e.moulding(
      [l, r],
      [
        [0.13, EAVES + lap * i],
        [0.2, EAVES + lap * i],
        [0.13, EAVES + lap * (i + 1)],
      ],
      false
    );

  e.b.use(LEDGE);
  e.moulding(
    [l - (turns[0] ? 0.08 : 0), r + (turns[1] ? 0.08 : 0)],
    [
      [0.1, TOP - 0.18],
      [0.27, TOP - 0.18],
      [0.27, TOP + 0.07],
      [-0.86, TOP + 0.07],
    ]
  );
}

function pier(e: Elevation, u: number, end: boolean) {
  const half = end ? 0.85 : 0.76;

  e.b.use(BRICK);
  e.block([u - half, u + half], [FOOT, 10.15], PIER, 0, "upright");
  e.moulding(
    [u - half - 0.12, u + half + 0.12],
    [
      [PIER + 0.13, FOOT],
      [PIER + 0.13, 0.95],
      [PIER, 1.2],
    ]
  );

  e.b.use(PARAPET);
  e.block([u - half - 0.12, u + half + 0.12], [10.12, 10.68], PIER + 0.14);

  if (end) return;

  // The rainwater pipe down beside it.
  e.b.use(DARK);
  e.block(
    [u + half + 0.04, u + half + 0.16],
    [0.2, 10.1],
    WALL + 0.14,
    WALL,
    "upright"
  );
}

function wall(side: Side, glass: PaneBuilder) {
  const { e, arches, piers, openings, turns } = side;
  const [l, r] = [turns[0] ? -WALL : 0, e.length + (turns[1] ? WALL : 0)];

  e.b.use(BRICK);
  e.skin([l, r], [FOOT, EAVES], WALL, [
    ...openings,
    ...arches.map((u): Opening => ({
      u: [u - RADIUS, u + RADIUS],
      y: [SPRING, SPRING + RADIUS],
      rise: RADIUS,
    })),
  ]);

  // A string course that runs between the piers, under the round windows.
  for (let i = 1; i < piers.length; i++) {
    e.b.use(RING);
    e.moulding(
      [piers[i - 1] + 0.76, piers[i] - 0.76],
      [
        [WALL, 7.56],
        [WALL + 0.14, 7.68],
        [WALL + 0.14, 7.96],
        [WALL, 7.98],
      ],
      false
    );
  }

  piers.forEach((u, i) => {
    pier(e, u, i === 0 || i === piers.length - 1);
  });

  for (const u of arches) arch(e, glass, u);

  parapet(side);
}

/** A steel awning over a door on the wharf, hung on two white rods. */
function awning(e: Elevation, u: number) {
  e.b.use(LEDGE);
  e.block([u - 1.78, u + 1.78], [4.12, 4.43], 3.3);

  e.b.use(WHITE);
  panel(e, [u - 1.78, u + 1.78], [4.4, 4.48], 3.32);

  for (const side of [-1, 1]) {
    rod(
      e.b,
      e.at([u + side * 1.68, 7.62, PIER - 0.02]),
      e.at([u + side * 1.68, 4.44, 3.05])
    );

    e.block(
      [u + side * 1.68 - 0.1, u + side * 1.68 + 0.1],
      [7.5, 7.78],
      WALL + 0.24,
      WALL
    );
  }
}

/** The name in white, standing off the parapet. */
function name(e: Elevation, u: number, y: number) {
  const look = { weight: 0.2, depth: 0.05, flat: true };

  e.b.use(WHITE);
  e.letters("SHED", [u - 2.22, y, 0.24], 0.38, look);
  e.disc(u - 1.4, y + 0.19, 0.06, 0.24, { sides: 6 });
  e.letters("22", [u - 0.86, y, 0.24], 0.38, look);
  e.letters("WELLINGTON", [u + 1.36, y, 0.24], 0.38, look);
}

/** The bar's sign: its name on a pale board, without the brewery's shield. */
function brewbar(e: Elevation, u: number) {
  e.b.use(BOARD);
  e.block([u - 2.35, u + 2.35], [12.5, 13.6], 0.32);

  e.b.use(0xc8c8c8);
  e.letters("BREWBAR", [u, 12.72, 0.33], 0.68, {
    weight: 0.23,
    depth: 0.05,
    flat: true,
  });
}

/** Pale stone blocks round a door, wider at their feet. */
function doorcase(e: Elevation, { u: [l, r], y: [, top] }: Opening) {
  e.b.use(STONE);

  for (const [a, b] of [
    [l - 0.5, l],
    [r, r + 0.5],
  ] as const) {
    e.block([a, b], [FOOT, top], WALL + 0.1, 0, "upright");
    e.block([a - 0.14, b + 0.14], [FOOT, 1.5], WALL + 0.16);
  }

  e.block([l - 0.72, r + 0.72], [top, top + 0.72], WALL + 0.16);

  // The light over the door.
  e.b.use(DARK);
  panel(e, [l, r], [2.06, top], 0.05);
}

function wharf(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [14.515, 4.211], [-14.68, -18.49]);
  const doors = [18.6, 25.63, 32.75];
  const upper = [4.35, 11.45, ...doors].map((u): Span => [u - 1.6, u + 1.6]);

  wall(
    {
      e,
      arches: [4.33, 11.43, 18.63, 25.63, 32.73],
      piers: [0.85, 7.83, 14.98, 22.03, 29.23, 36.12],
      openings: upper.map((u, i) => ({ u, y: [i < 2 ? 5.3 : FOOT, 7.45] })),
      turns: [true, false],
    },
    glass
  );

  for (const u of upper) frame(e, { u, y: [5.3, 7.45] });

  for (const u of doors) {
    b.use(WHITE);
    e.block([u - 1.6, u + 1.6], [4.24, 5.32], 0.1);

    b.use(DARK);
    panel(e, [u - 1.6, u + 1.6], [FOOT, 0.48], 0.05);

    awning(e, u);
  }

  // Only the middle door has pale stone up either side.
  b.use(STONE);

  for (const side of [-1, 1])
    e.block(
      [25.63 + side * 1.94 - 0.34, 25.63 + side * 1.94 + 0.34],
      [FOOT, 5.4],
      WALL + 0.1
    );

  brewbar(e, 18.7);
  name(e, 18.7, 11.08);

  // The flagpole on the pier beside the first door.
  b.use(WHITE);
  rod(b, e.at([14.98, 6.2, PIER + 0.1]), e.at([14.98, 10.9, PIER + 0.4]));
}

function cableStreet(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-31.22, 2.61], [3.04, 29.45]);

  const shops = [9.65, 16.75, 23.95, 31.1].map((l): Opening => ({
    u: [l - 0.08, l + 3.18],
    y: [FOOT, 4.25],
  }));

  const garage: Opening = { u: [2.5, 5.6], y: [FOOT, 4.35] };
  const door: Opening = { u: [38.6, 40.2], y: [FOOT, 3.4] };
  const upper: Opening = { u: [37.95, 40.95], y: [5.3, 7.5] };

  wall(
    {
      e,
      arches: [4.0, 11.1, 18.3, 25.4, 32.6, 39.45],
      piers: [0.9, 7.5, 14.7, 21.8, 29.0, 36.15, 42.62],
      openings: [garage, ...shops, door, upper],
      turns: [false, true],
    },
    glass
  );

  frame(e, upper);
  doorcase(e, door);

  for (const { u } of [garage, ...shops]) {
    b.use(STONE);
    e.block([u[0] - 0.25, u[1] + 0.25], [4.25, 4.72], WALL + 0.08);
  }

  b.use(DARK);

  for (const { u } of shops) panel(e, u, [FOOT, 0.42], 0.05);

  brewbar(e, 21.9);
  name(e, 21.9, 11.08);
}

function taranakiStreet(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [3.04, 29.45], [14.52, 4.22]);

  const door: Opening = { u: [3.7, 5.62], y: [FOOT, 3.05] };

  const upper: Opening[] = [
    { u: [2.42, 5.6], y: [5.1, 7.5] },
    { u: [8.92, 12.2], y: [5.1, 7.5] },
    { u: [15.65, 18.8], y: [4.25, 7.5] },
  ];

  const ways: Opening[] = [
    { u: [8.92, 12.2], y: [FOOT, 4.25] },
    { u: [15.55, 18.85], y: [FOOT, 3.85] },
  ];

  const store: Opening[] = [
    { u: [22.4, 25.55], y: [5.42, 7.03] },
    { u: [22.4, 25.55], y: [2.55, 3.95] },
  ];

  wall(
    {
      e,
      arches: [4.08, 10.6, 17.24, 23.97],
      piers: [0.95, 7.25, 13.92, 20.75, 26.9],
      openings: [door, ...upper, ...ways, ...store],
      turns: [true, true],
    },
    glass
  );

  for (const opening of upper) frame(e, opening);

  doorcase(e, door);

  b.use(STONE);

  for (const opening of store) {
    e.surround(opening, 0.34, WALL + 0.06);
    e.block(
      [opening.u[0] - 0.34, opening.u[1] + 0.34],
      [opening.y[0] - 0.36, opening.y[0]],
      WALL + 0.06
    );
  }

  b.use(DARK);

  for (const { u } of ways) panel(e, u, [FOOT, 0.2], 0.05);

  // The awning over the way in, with its rods and a string of lamps.
  b.use(DARK);
  e.block([8.7, 12.42], [3.98, 4.28], 2.98);

  b.use(WHITE);

  for (const u of [8.85, 12.27])
    rod(b, e.at([u, 7.7, PIER]), e.at([u, 4.25, 2.75]));

  b.use(0x808080, 0xffffff);
  e.row([8.85, 12.27], [3.8, 3.93], 2.99, 0.55, 0.12, 2.88);

  name(e, 13.95, 11.08);
}

/** The low bar built out on the wharf: tin over glass, by a brick yard wall. */
function annexe(b: ModelBuilder) {
  const front = new Elevation(b, [17.19, -1.4], [4.49, -7.4]);
  const west = new Elevation(b, [4.3, -7.45], [3.0, -4.72]);
  const east = new Elevation(b, [14.52, 4.22], [17.19, -1.4]);

  const tin = (e: Elevation, u: Span, [low, high]: Span, v: number) => {
    const ribs = Math.round((high - low) / 0.28);

    b.use(TIN);
    e.block(u, [low, high], v);
    b.use(0x868686);

    for (let i = 1; i < ribs; i++) {
      const y = low + ((high - low) * i) / ribs;

      panel(e, u, [y - 0.05, y + 0.05], v + 0.01);
    }
  };

  const { length } = front;

  tin(front, [3.9, length + 0.3], [3.62, 5.95], 0.34);
  tin(west, [-0.3, west.length], [3.62, 5.95], 0.34);
  tin(front, [-0.1, 3.9], [4.75, 5.95], 0.08);
  tin(east, [0.3, east.length + 0.1], [4.75, 5.95], 0.08);

  b.use(BRICK);
  front.block([-0.1, 3.9], [FOOT, 4.75], 0.09, 0, "upright");
  east.block([0.3, east.length + 0.1], [FOOT, 4.75], 0.09, 0, "upright");

  for (const u of [0.32, 3.55]) {
    b.use(BRICK);
    front.block([u - 0.42, u + 0.42], [FOOT, 4.95], 0.42);
    b.use(LEDGE);
    front.block([u - 0.48, u + 0.48], [4.95, 5.12], 0.48);
  }

  b.use(WHITE);
  front.row([4.0, length], [FOOT, 3.62], 0.06, 3.3, 0.14);
  panel(front, [4.0, length], [FOOT, 0.35], 0.055);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  wharf(b, glass);
  cableStreet(b, glass);
  taranakiStreet(b, glass);
  annexe(b);

  return { solid: b.build(), glass: glass.build() };
}

export const shed22: Civic = {
  id: "shed22",
  name: "Shed 22",
  osm: 62153738,
  site: [1749044.4, 5427519.3, 2.2],
  create,
};
