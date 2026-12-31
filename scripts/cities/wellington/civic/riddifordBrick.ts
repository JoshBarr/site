import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { bars, strut } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { canopy, shopFronts } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";
import { ledge } from "./warehouseParts";

// 138 to 140 Riddiford Street in Newtown: three storeys of painted render with
// blocky pilasters, a half-round fan over each end one, and an iron balcony
// over the Middle Eastern Market. No name or date on it shows in any photo.
//
// The council's block is behind it, sides and all. The front's off Andrew
// Surgenor's photo of 2016 on Wikimedia Commons, for the ornament, and Alixun's
// of April 2025 on Panoramax, for how it is now. Its sizes are off the council's
// aerial photos (2022).
//
// Guessed: the shops' fronts, in the verandah's shade in every photo, and the
// plasterwork between the storeys, which is only worn scrolls from the street.

const WALL = 0xb6b6b6;
const TRIM = 0x848484;
const SURROUND = 0x9c9c9c;
const SASH = 0x565656;
const IRON = 0x505050;

const OUT = 9.44;
const LONG: Span = [-2.13, 9.02];
const MIDDLE = 3.445;
const REACH = 2.6;
const FASCIA: Span = [2.65, 3.2];
const TOP = 12.66;

const ground = () => -0.9;

/** The middles of the paired windows, and of the pilasters. */
const PAIRS = [MIDDLE - 3.25, MIDDLE + 3.25];
const INNER = [2.475, 4.775];
const OUTER = [LONG[0] + 0.2, LONG[1] - 0.2];

/** A pair's two windows, or the one in the middle. */
const pair = (u: number, y: Span, rise = 0): Opening[] =>
  [-1, 1].map((way) => ({
    u: around(u + way * 0.575, 0.41),
    y,
    rise,
  }));

/** The flat moulding round some openings, in pieces between them. */
function framed(wall: Elevation, holes: readonly Opening[], y: Span) {
  const v = 0.05;
  const edge = 0.24;
  const [low, high] = holes[0].y;
  const [l, r] = [holes[0].u[0], holes[holes.length - 1].u[1]];
  wall.b.use(SURROUND);
  wall.block([l - edge, l], y, v, 0, "upright");
  wall.block([r, r + edge], y, v, 0, "upright");
  patch(wall, [l, r], [high, y[1]], v);

  if (y[0] < low) patch(wall, [l, r], [y[0], low], v);

  for (let i = 1; i < holes.length; i++)
    wall.block(
      [holes[i - 1].u[1], holes[i].u[0]],
      [low, high],
      v,
      0,
      "upright"
    );
}

/** A half-round hood with a fan in it, on the head of an end pilaster. */
function fan(wall: Elevation, u: number) {
  const { b } = wall;

  const arch = (radius: number, y: number) =>
    Array.from({ length: 13 }, (_, i): Span => {
      const angle = (Math.PI * i) / 12;

      return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    });

  const y = 7.52;
  b.use(TRIM);
  ledge(wall, around(u, 0.44), [7.08, 7.36], 0.42);
  wall.shape([[u - 0.45, 7.34], [u + 0.45, 7.34], ...arch(0.45, y)], 0.44);
  b.use(shade(TRIM, 0.72));
  sheet(wall, arch(0.33, y - 0.03), 0.446);
  b.use(shade(TRIM, 1.16));

  for (let i = 0; i < 5; i++) {
    const angle = (Math.PI * (i + 0.5)) / 5;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];

    sheet(
      wall,
      [
        [u + x * 0.07, y - 0.03 + z * 0.07],
        [u + x * 0.27 + z * 0.055, y - 0.03 + z * 0.27 - x * 0.055],
        [u + x * 0.31, y - 0.03 + z * 0.31],
        [u + x * 0.27 - z * 0.055, y - 0.03 + z * 0.27 + x * 0.055],
      ],
      0.452
    );
  }
}

function pilasters(wall: Elevation) {
  const { b } = wall;

  for (const u of [...OUTER, ...INNER]) {
    const end = OUTER.includes(u);
    const half = end ? 0.2 : 0.22;
    b.use(shade(TRIM, 0.86));
    patch(wall, around(u, half), [3.2, 7.1], 0.03);
    b.use(TRIM);

    // Blocks below, and a plain shaft with a cap above.
    for (let i = 0; i < 9; i++)
      wall.block(around(u, half), [3.24 + i * 0.43, 3.58 + i * 0.43], 0.1);
    wall.block(around(u, half - 0.03), [7.6, 10.7], 0.09);
    wall.block(around(u, half + 0.04), [7.9, 8.12], 0.13);
    ledge(wall, around(u, half + 0.07), [10.3, 10.66], 0.2);
  }

  for (const u of OUTER) fan(wall, u);
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const first = PAIRS.map((u) => pair(u, [4.85, 6.75], 0.14));
  const second = PAIRS.map((u) => pair(u, [8.45, 10.2]));

  const doors: Opening[] = [
    { u: around(MIDDLE, 0.45), y: [3.9, 6.75], rise: 0.14 },
    { u: around(MIDDLE, 0.45), y: [8, 10.2] },
  ];

  const all = [...first, ...second, [doors[0]], [doors[1]]];
  b.use(WALL);
  wall.skin(LONG, [3.1, 12.3], 0, all.flat(), -0.26);

  for (const [i, hole] of all.flat().entries()) {
    const door = doors.includes(hole);
    sashes(wall, glass, hole, {
      v: -0.2,
      paint: SASH,
      meet: door ? 0.72 : 0.5,
      lit: 0.7,
      glow: 0x6c,
      frame: 0.08,
      seed: 138 + i * 3,
    });
  }

  for (const holes of first) framed(wall, holes, [4.85, 6.98]);

  for (const holes of second) framed(wall, holes, [8.45, 10.36]);
  framed(wall, [doors[0]], [3.9, 6.98]);
  framed(wall, [doors[1]], [8, 10.36]);

  // Brackets over the first floor's windows, up to the hoods over them.
  b.use(TRIM);

  for (const { u } of [...first.flat(), doors[0]])
    wall.block(around((u[0] + u[1]) / 2, 0.08), [6.66, 7.24], 0.2);

  // The cornice over the first floor, further out over each group of windows.
  ledge(wall, [LONG[0] + 0.3, LONG[1] - 0.3], [7.26, 7.58], 0.16, 0, false);

  for (const [u, half] of [
    [PAIRS[0], 1.5],
    [PAIRS[1], 1.5],
    [MIDDLE, 1.62],
  ])
    ledge(wall, around(u, half), [7.22, 7.6], 0.36);

  // Sills, a scalloped edge under each, and the scrolls between the storeys.
  for (const u of PAIRS)
    for (const y of [4.62, 8.22]) {
      b.use(TRIM);
      ledge(wall, around(u, 1.42), [y, y + 0.23], 0.17);
      b.use(shade(TRIM, 0.94));
      wall.row(around(u, 1.3), [y - 0.13, y], 0.07, 0.32, 0.2, 0);
    }

  b.use(shade(WALL, 0.84));

  for (const u of PAIRS)
    for (let i = 0; i < 7; i++) {
      const at = u + (i - 3) * 0.33;
      wall.disc(at, 7.8 + (i % 2 ? 0.04 : -0.02), 0.09, 0.012, { sides: 7 });
      patch(wall, around(at + 0.16, 0.08), [7.78, 7.82], 0.012);
    }

  // The deep band under the parapet, with a line above and below it.
  b.use(TRIM);
  patch(wall, LONG, [10.78, 11.52], 0.04);
  ledge(wall, LONG, [10.66, 10.82], 0.2);
  ledge(wall, LONG, [11.46, 11.62], 0.16);
  crown(
    wall,
    [
      [LONG[0], TOP],
      [LONG[1], TOP],
    ],
    12.24,
    [0.02, -0.62],
    { tone: WALL, cap: TRIM, lip: 0.05 }
  );
}

function balcony(wall: Elevation) {
  const { b } = wall;
  const [l, r]: Span = [1.2, 5.75];
  const out = 1.2;
  b.use(shade(WALL, 0.94));
  wall.block([l, r], [3.24, 3.9], out);

  const sides = [
    new Elevation(b, wall.place(l, 0), wall.place(l, out)),
    new Elevation(b, wall.place(r, out), wall.place(r, 0)),
  ];

  const front = new Elevation(b, wall.place(l, out), wall.place(r, out));
  b.use(IRON);

  for (const side of [front, ...sides]) {
    bars(side, [0, side.length], [4.02, 4.98], -0.04, { every: 0.15 });
    wall.b.use(IRON);
  }

  for (const [u, v] of [
    [l + 0.04, out - 0.04],
    [(l + r) / 2 - 0.75, out - 0.04],
    [(l + r) / 2 + 0.75, out - 0.04],
    [r - 0.04, out - 0.04],
  ])
    wall.block(around(u, 0.035), [3.6, 5.04], v + 0.06, v - 0.02);

  // The small guard at the door on the top floor.
  wall.block(around(MIDDLE, 0.62), [7.6, 7.66], 0.62, 0.3);
  bars(wall, around(MIDDLE, 0.6), [7.66, 8.6], 0.6, { every: 0.15 });

  for (const u of [MIDDLE - 0.6, MIDDLE + 0.6])
    strut(wall, [u, 8.58, 0], [u, 8.58, 0.6], 0.025);
}

function verandah(wall: Elevation) {
  const { b } = wall;
  canopy(wall, LONG, {
    high: 3.26,
    low: 3.14,
    soffit: 2.72,
    reach: REACH,
    roof: 0x787878,
  });
  signboard(wall, LONG, FASCIA, REACH + 0.05, 0x646464);

  // The market's sign: a board with a curved head, in a frame.
  const [middle, half, foot, spring, rise] = [3.35, 1.7, 2.56, 3.42, 0.36];

  const board = (wide: number, low: number, high: number): Span[] => [
    [middle - wide, low],
    [middle + wide, low],
    ...Array.from({ length: 9 }, (_, i): Span => {
      const t = 1 - i / 4;

      return [middle + t * wide, high + rise * (1 - t * t)];
    }),
  ];

  b.use(0x6c6c6c);
  wall.shape(board(half, foot, spring), REACH + 0.14, REACH + 0.04);
  wall.face(
    board(half, foot, spring).map(([u, y]) => [u, y, REACH + 0.04] as const),
    [0, 0, -1]
  );
  b.use(0xcacaca, 0x1c1c1c);
  sheet(wall, board(half - 0.1, foot + 0.08, spring - 0.08), REACH + 0.146);
  lamps(wall, LONG, 2.72, 1.3, 2.4);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-1.72, 1.28], across: 2, over: 2 },
      { u: [1.5, 2.5], door: true, across: 1, over: 1 },
      { u: [2.94, 3.94], dark: true },
      { u: [4.4, 5.4], door: true, across: 1, over: 1 },
      { u: [5.62, 8.62], across: 2, over: 2 },
    ],
    {
      foot: ground,
      top: 2.3,
      up: 3.1,
      line: 1.7,
      tone: 0x565656,
      frame: 0xb4b4b4,
      riser: 0.55,
      glow: 0x84,
      seed: 138,
      along: LONG,
    }
  );
  upstairs(front, glass);
  returns(front, WALL, [-1.5, 12.3], LONG);
  pilasters(front);
  balcony(front);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const riddifordBrick: Civic = {
  id: "riddiford-brick",
  name: "138 to 140 Riddiford Street",
  osm: 553204351,
  site: [1748934.8, 5424993.2, 21.9],
  create,
};
