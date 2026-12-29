import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { fill } from "./glass";
import { sign, widthOf } from "./letters";
import { carved, etched } from "./petonePictures";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Petone Settlers Museum, built in 1939 as the Wellington Provincial
// Centennial Memorial: a tall plain Hall of Memories, with the bow of the
// Aurora coming out from under its arched window, between two low wings that
// were bathers' changing rooms.
//
// It's the whole building, as the city's block is one flat box 4.3 m high. The
// plan is OpenStreetMap's, moved 0.6 m to where the lidar has it, and the
// heights are the lidar's. The front, its window and its words are measured
// off Gordon Haws's photo of 2005; the sides, doors, lamps and grilles off
// Ulrich Lange's of 2017 and two the owner of this site sent, after the
// repaint of 2016, which also have the signs in the garden. The lamps by themselves at each end, the bowls and the
// paved stage are off the aerial photo of 2025.
//
// Guessed: the side on the beach, which no photo turned up of (only that its
// opening was glazed again in 2016), and the west end, drawn as the east one is.
// The window's picture and the carvings are in petonePictures.ts.
//
// It's on the building's own lines: u runs along the beach to the east, from
// the middle of the hall, and d toward the sea.

const TURN = (21.26 * Math.PI) / 180;
const SHIFT = -0.6;

const CREAM = 0xbcbcbc;
const EDGE = 0xc6c6c6;
const LINE = 0x9e9e9e;
const WORDS = 0x8e8e8e;
const CARVED = 0xacacac;
const DOOR = 0x888888;
const ROOFING = 0xa6a6a6;
const DARK = 0x3c3c3c;
const IRON = 0x3a3a3a;
const PAVING = 0x767676;

const DOWN = -0.5;

/** The hall: half its width, its front and back, and its top. */
const HALF = 4.75;
const FRONT = -8.75;
const BACK = 0.4;
const TOP = 11.15;

/** The wings: how far they go, their front and back, and their heights. */
const END = 20;
const WING = -1.05;
const REAR = 7.5;
const PARAPET = 4.1;
const LOW = 3.72;

/** Where a wing's front stops short of the hall. */
const LINK = 5.9;

const at = (u: number, y: number, d: number): Vec => [
  (u + SHIFT) * Math.cos(TURN) - d * Math.sin(TURN),
  y,
  (u + SHIFT) * Math.sin(TURN) + d * Math.cos(TURN),
];

const place = (u: number, d: number): Place => {
  const [x, , z] = at(u, 0, d);

  return [x, z];
};

const around = (u: number, half: number): Span => [u - half, u + half];

/** A block on the plan, with no underside. */
function block(b: ModelBuilder, u: Span, [low, high]: Span, d: Span) {
  const loop = (y: number): Vec[] => [
    at(u[0], y, d[0]),
    at(u[1], y, d[0]),
    at(u[1], y, d[1]),
    at(u[0], y, d[1]),
  ];

  const top = loop(high);
  b.loft([loop(low), top], { caps: false });
  b.polygon(at((u[0] + u[1]) / 2, low, (d[0] + d[1]) / 2), top);
}

/** A round shape on the plan, from rings of [radius, height]. */
function turned(b: ModelBuilder, [u, d]: Span, rings: Span[], sides = 12) {
  b.loft(
    rings.map(([r, y]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2;

        return at(u + Math.cos(angle) * r, y, d + Math.sin(angle) * r);
      })
    )
  );
}

/** Words spread to a width, as these are, with wide gaps. */
function spread(
  wall: Elevation,
  text: string,
  [u, y]: Span,
  size: number,
  wide: number
) {
  const letters = [...text];
  const widths = letters.map((c) => (c === " " ? 0.7 : widthOf(c)) * size);
  const own = widths.reduce((sum, w) => sum + w, 0);
  const gap = (wide - own) / (letters.length - 1);
  let from = u - wide / 2;

  letters.forEach((c, i) => {
    if (c !== " ")
      wall.letters(c, [from + widths[i] / 2, y, 0.004], size, {
        weight: 0.11,
        depth: 0.012,
        flat: true,
      });
    from += widths[i] + gap;
  });
}

/** An eight-sided column with a lantern on it, `high` m to the column's top. */
function lamp(b: ModelBuilder, [u, d]: Span, base: number, plinth: number) {
  const high = 6.5;

  b.use(EDGE);
  block(b, around(u, base / 2), [DOWN, plinth], around(d, base / 2));
  turned(
    b,
    [u, d],
    [
      [0.28, plinth],
      [0.26, high - 0.24],
      [0.31, high - 0.22],
      [0.31, high],
    ],
    8
  );

  b.use(IRON);
  turned(
    b,
    [u, d],
    [
      [0.27, high],
      [0.27, high + 0.05],
      [0.14, high + 0.07],
      [0.14, high + 0.17],
    ],
    8
  );
  turned(
    b,
    [u, d],
    [
      [0.25, high + 0.17],
      [0.25, high + 0.23],
    ],
    8
  );
  turned(
    b,
    [u, d],
    [
      [0.27, high + 0.84],
      [0.27, high + 0.9],
      [0.12, high + 0.96],
    ],
    8
  );

  // Its ribbed glass, and the bars at its corners.
  b.use(0x9a9a9a, 0xe0e0e0);
  turned(
    b,
    [u, d],
    [
      [0.19, high + 0.23],
      [0.19, high + 0.84],
    ],
    8
  );
  b.use(IRON);

  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    const [x, z] = [u + Math.cos(angle) * 0.22, d + Math.sin(angle) * 0.22];

    block(b, around(x, 0.022), [high + 0.22, high + 0.85], around(z, 0.022));
  }
}

/** A side of the hall: its name, its door between two lamps, and the carving. */
function side(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b, length } = wall;
  const door: Opening = { u: around(u, 0.92), y: [0.06, 2.5] };
  const light: Opening = { u: around(u, 0.92), y: [2.86, 3.6] };

  b.use(CREAM);
  wall.skin([0, length], [DOWN, TOP - 0.26], 0, [door, light], -0.3);
  b.use(WORDS);
  spread(wall, "PETONE", [u, 9.33], 0.36, 2.8);
  spread(wall, "SETTLERS", [u, 8.52], 0.36, 3.5);
  spread(wall, "MUSEUM", [u, 7.69], 0.36, 2.85);

  // The frame round it all, its ledge, and the fluted band over the door.
  b.use(EDGE);

  for (const s of [-1, 1])
    wall.block(around(u + s * 1.02, 0.1), [DOWN, 5.84], 0.1, 0, "upright");

  wall.block(around(u, 1.22), [5.84, 6.02], 0.3);
  wall.block(around(u, 0.92), [2.5, 2.86], 0.05);
  wall.row(around(u, 0.9), [2.56, 2.72], 0.09, 0.1, 0.05, 0.05);
  b.use(CARVED);
  wall.block([u - 0.92, u + 0.92], [3.78, 5.84], 0.03, 0.02);
  carved(wall, [u, 3.78], { face: CREAM, edge: LINE });

  // The leaded light over the door.
  wall.glaze(glass, light, {
    v: -0.16,
    across: 1,
    lit: 1,
    glow: 0xb0,
    behind: 0x6a,
  });
  b.use(EDGE);

  for (const [x, y, w, h] of [
    [0, 0.59, 0.68, 0.012],
    [0, 0.14, 0.68, 0.012],
    ...[-1, 1].flatMap((s) => [
      [s * 0.68, 0.365, 0.012, 0.225],
      [s * 0.515, 0.36, 0.012, 0.1],
      [s * 0.42, 0.265, 0.1, 0.012],
      [s * 0.32, 0.13, 0.012, 0.13],
      [s * 0.32, 0.6, 0.012, 0.13],
      [s * 0.515, 0.66, 0.012, 0.07],
      [s * 0.515, 0.07, 0.012, 0.07],
    ]),
  ])
    wall.block(
      around(u + x, w),
      around(light.y[0] + y, h),
      -0.13,
      -0.15,
      "upright"
    );

  // Two leaves of four square panels.
  b.use(DOOR);
  wall.block(door.u, door.y, -0.2, -0.3);

  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const [x, y] = [u + s * 0.45, 0.6 + i * 0.5];

      b.use(0x9c9c9c);
      wall.block(around(x, 0.19), around(y, 0.19), -0.175, -0.2);
      b.use(0x7a7a7a);
      wall.block(around(x, 0.115), around(y, 0.115), -0.17, -0.175, "upright");
    }

  b.use(DARK);

  for (const s of [-1, 1])
    wall.block(around(u + s * 0.09, 0.03), [1.02, 1.42], -0.12, -0.2);
  wall.block(around(u, 0.01), door.y, -0.19, -0.2);

  // Wires from the lamps, to a pipe across the wall.
  b.use(LINE);
  wall.block([u - 2.1, u + 3.2], around(6.58, 0.018), 0.03);
}

/** The bow of the Aurora on its plinth, with the sea breaking round it. */
function ship(wall: Elevation, u: number) {
  const { b } = wall;

  // The plinth steps out to a face with a plaque on it.
  const edge: Span[] = [
    [-2.62, 0],
    [-0.95, 1.5],
    [0.95, 1.5],
    [2.62, 0],
  ];

  b.use(CREAM);

  const ring = (y: number, k = 1) =>
    edge.map(([a, v]) => wall.at([u + a * k, y, v * k]));

  b.loft([ring(DOWN), ring(1)], { caps: false });
  b.polygon(wall.at([u, 0, 0.5]), ring(1));
  b.use(0x6c6c6c);
  wall.block(around(u, 0.52), [0.2, 0.86], 1.52, 1.5);

  // Waves, in points round the hull.
  b.use(EDGE);

  const rim = Array.from({ length: 15 }, (_, i): Span => {
    const t = (i / 14) * 3;
    const k = Math.min(Math.floor(t), 2);
    const [p, q] = [edge[k], edge[k + 1]];

    return [p[0] + (q[0] - p[0]) * (t - k), p[1] + (q[1] - p[1]) * (t - k)];
  });

  const crest = rim.map(([a, v], i): Vec => {
    const lift = i % 2 ? 0.34 : 0.14;

    return wall.at([u + a * 0.62, 1 + lift, v * 0.72]);
  });

  const foot = rim.map(([a, v]): Vec => wall.at([u + a, 1.02, v]));
  const inside = wall.at([u, 0, 0.3]);
  const middle = wall.at([u, 1.42, 0.4]);

  for (let i = 1; i < rim.length; i++) {
    b.quad(inside, foot[i - 1], foot[i], crest[i], crest[i - 1]);
    b.triangle(inside, crest[i - 1], crest[i], middle);
  }

  // The hull: `s` along it to the stem, `t` up its side.
  const deck = (s: number) => 2.72 + 0.6 * s ** 1.6;

  const hull = (s: number, t: number, hand: number, out = 0): Vec => {
    const half =
      0.92 * Math.max(1 - s ** (2 + t), 0) ** 0.75 * (0.8 + 0.2 * t ** 0.7);

    return wall.at([
      u + hand * (half + 0.025 + out),
      1.25 + (deck(s) - 1.25) * t,
      -0.42 + s * (1.7 + 0.5 * t),
    ]);
  };

  const heart = wall.at([u, 1.9, 0]);
  const steps = [0, 0.25, 0.45, 0.62, 0.77, 0.9, 1];

  for (const hand of [-1, 1]) {
    b.use(EDGE);

    for (let i = 1; i < steps.length; i++)
      for (let k = 0; k < 4; k++) {
        const [s, e] = [steps[i - 1], steps[i]];
        const [low, high] = [k / 4, (k + 1) / 4];

        b.quad(
          heart,
          hull(s, low, hand),
          hull(e, low, hand),
          hull(e, high, hand),
          hull(s, high, hand)
        );
      }

    // Her wales, and the rail.
    for (const [low, high, tone] of [
      [0.5, 0.54, LINE],
      [0.74, 0.8, LINE],
      [0.97, 1.05, CREAM],
    ]) {
      b.use(tone);

      for (let i = 1; i < steps.length; i++)
        b.quad(
          heart,
          hull(steps[i - 1], low, hand, 0.03),
          hull(steps[i], low, hand, 0.03),
          hull(steps[i], high, hand, 0.03),
          hull(steps[i - 1], high, hand, 0.03)
        );
    }
  }

  b.use(CREAM);

  for (let i = 1; i < steps.length; i++)
    b.quad(
      heart,
      hull(steps[i - 1], 0.94, -1),
      hull(steps[i], 0.94, -1),
      hull(steps[i], 0.94, 1),
      hull(steps[i - 1], 0.94, 1)
    );

  // Her name, each letter turned with the bow and higher than the last.
  b.use(LINE);

  for (const hand of [-1, 1])
    [..."AURORA"].forEach((letter, i) => {
      const k = hand < 0 ? i : 5 - i;
      const [stern, bow] = [0.2 + k * 0.075, 0.26 + k * 0.075];
      const start = hull(hand < 0 ? stern : bow, 0.82, hand, 0.035);
      const end = hull(hand < 0 ? bow : stern, 0.82, hand, 0.035);
      const [dx, dz] = [end[0] - start[0], end[2] - start[2]];
      const length = Math.hypot(dx, dz);

      sign(b, letter, start, [dx / length, dz / length], {
        size: 0.17,
        weight: 0.18,
        depth: 0.015,
      });
    });

  // Her stem, the figure under it, and what's left of the bowsprit.
  b.use(EDGE);
  b.cylinder(wall.at([u, 1.3, 1.3]), wall.at([u, 3.36, 1.82]), 0.05);
  b.cylinder(wall.at([u, 2.62, 1.76]), wall.at([u, 3.05, 1.9]), 0.09);
  b.cylinder(wall.at([u, 3.15, 1.55]), wall.at([u, 3.85, 2.3]), 0.065);
}

/** The arched window, etched with the settlers' meeting with Te Āti Awa. */
function front(wall: Elevation) {
  const { b, length } = wall;
  const u = length / 2;

  const arch: Opening = { u: around(u, 1.68), y: [1.02, 8.02], rise: 1.68 };

  b.use(CREAM);
  wall.skin([0, length], [DOWN, TOP - 0.26], 0, [arch], -0.58);
  b.use(EDGE);
  wall.surround(arch, 0.14, 0.035, 0);
  wall.surround(
    { u: around(u, 1.82), y: [1.02, 8.16], rise: 1.82 },
    0.12,
    0.07
  );

  b.use(WORDS);
  spread(wall, "WELLINGTON PROVINCIAL", [u, 9.93], 0.33, 7);
  spread(wall, "CENTENNIAL MEMORIAL", [u, 9.38], 0.33, 6.25);

  // The picture's all there is of the glass, as a pane's own shine hides it.
  etched(wall, u, -0.56);
  const y: Span = [1.02, 8.1];

  // Coffers round the underside of the arch.
  const spring = arch.y[1] - 1.68;

  for (let i = 0; i < 11; i++) {
    const middle = ((i + 0.5) / 11) * Math.PI;

    for (const [half, wide, tone, r] of [
      [0.1, 0.19, LINE, 1.672],
      [0.06, 0.12, 0x808080, 1.666],
    ]) {
      const [p, q] = [middle - half, middle + half].map((angle): Span => [
        u + Math.cos(angle) * r,
        spring + Math.sin(angle) * r,
      ]);

      b.use(tone);
      wall.face(
        [
          [...p, -0.29 - wide],
          [...q, -0.29 - wide],
          [...q, -0.29 + wide],
          [...p, -0.29 + wide],
        ],
        [-Math.cos(middle), -Math.sin(middle), 0]
      );
    }
  }

  b.use(EDGE);

  for (const s of [-1, 1])
    wall.block(around(u + s * 0.56, 0.03), y, -0.43, -0.5, "upright");

  for (const bar of [3.19, 4.72, 6.25])
    wall.block(around(u, 1.7), around(bar, 0.03), -0.43, -0.5);

  ship(wall, u);
}

function hall(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, place(HALF, FRONT), place(-HALF, FRONT));
  const west = new Elevation(b, place(-HALF, FRONT), place(-HALF, BACK));
  const east = new Elevation(b, place(HALF, BACK), place(HALF, FRONT));
  const south = new Elevation(b, place(-HALF, BACK), place(HALF, BACK));
  const door = 4.62;

  front(north);
  side(west, glass, door);
  side(east, glass, east.length - door);
  b.use(CREAM);
  south.skin([0, south.length], [LOW, TOP - 0.26], 0, []);

  // A step at the foot, a coping set back a little, and the roof inside it.
  for (const wall of [north, west, east]) {
    const gap = wall === north ? 2.62 : 1.12;

    const middle =
      wall === north
        ? wall.length / 2
        : wall === west
          ? door
          : wall.length - door;

    b.use(CREAM);
    wall.block([-0.07, middle - gap], [DOWN, 0.95], 0.07);
    wall.block([middle + gap, wall.length + 0.07], [DOWN, 0.95], 0.07);
  }

  b.use(EDGE);
  const inner = HALF - 0.05;

  for (const [u, d] of [
    [
      [-inner, inner],
      [FRONT + 0.05, FRONT + 0.35],
    ],
    [
      [-inner, inner],
      [BACK - 0.35, BACK - 0.05],
    ],
    [
      [-inner, -inner + 0.3],
      [FRONT + 0.05, BACK - 0.05],
    ],
    [
      [inner - 0.3, inner],
      [FRONT + 0.05, BACK - 0.05],
    ],
  ] satisfies [Span, Span][])
    block(b, u, [TOP - 0.27, TOP], d);
  b.use(ROOFING);
  b.quad(
    at(0, 0, -4),
    at(-HALF, TOP - 0.2, FRONT),
    at(HALF, TOP - 0.2, FRONT),
    at(HALF, TOP - 0.2, BACK),
    at(-HALF, TOP - 0.2, BACK)
  );

  // The wall's own top, under the coping's set back.
  b.use(CREAM);
  b.quad(
    at(0, 0, -4),
    at(-HALF, TOP - 0.26, FRONT),
    at(HALF, TOP - 0.26, FRONT),
    at(HALF, TOP - 0.26, BACK),
    at(-HALF, TOP - 0.26, BACK)
  );

  for (const s of [-1, 1])
    for (const d of [FRONT + 2.52, FRONT + 6.73])
      lamp(b, [s * (HALF + 0.47), d], 0.82, 0.5);
}

/** A window of pierced concrete, `u` its middle. */
function grille(wall: Elevation, u: number, y: Span) {
  const { b } = wall;
  const rows = 9;
  const rise = (y[1] - y[0]) / rows;

  b.use(DARK, 0x3a3a3a);
  wall.block(around(u, 0.33), y, -0.2, -0.22);
  b.use(EDGE);
  wall.block(around(u, 0.035), y, -0.05, -0.2, "upright");

  for (let i = 0; i < rows; i++) {
    const low = y[0] + rise * i;

    wall.block(around(u, 0.33), [low, low + 0.07], -0.05, -0.2);

    // Every other one's narrower.
    if (i % 2)
      for (const s of [-1, 1])
        wall.block(
          around(u + s * 0.27, 0.06),
          [low, low + rise],
          -0.05,
          -0.2,
          "upright"
        );
  }

  wall.block(around(u, 0.37), [y[1], y[1] + 0.07], 0.04);
}

/** One of the wings, on the side of `hand`. */
function wing(b: ModelBuilder, hand: 1 | -1) {
  const between = (p: Place, q: Place) =>
    hand > 0 ? new Elevation(b, p, q) : new Elevation(b, q, p);

  const wall = between(place(hand * END, WING), place(hand * LINK, WING));
  const y: Span = [1.05, 3.15];

  const middles = [1.85, 5.28, 8.71, 12.14].map((u) =>
    hand > 0 ? u : wall.length - u
  );

  b.use(CREAM);
  wall.skin(
    [0, wall.length],
    [DOWN, PARAPET - 0.12],
    0,
    middles.map((u) => ({ u: around(u, 0.33), y })),
    -0.22
  );

  for (const u of middles) grille(wall, u, y);
  b.use(LINE);

  for (const line of [0.82, 0.94])
    wall.block([0, wall.length], [line, line + 0.025], 0.004, 0);

  // Its own short sides, the coping, and the roof behind it.
  b.use(CREAM);

  for (const [u, d] of [
    [
      [hand * (LINK + 0.01), hand * LINK],
      [WING, 0.4],
    ],
    [
      [hand * (END - 0.02), hand * END],
      [WING, 2.4],
    ],
  ])
    block(
      b,
      [Math.min(u[0], u[1]), Math.max(u[0], u[1])],
      [DOWN, PARAPET - 0.12],
      [d[0], d[1]]
    );

  const span = (from: number, to: number): Span => [
    Math.min(hand * from, hand * to),
    Math.max(hand * from, hand * to),
  ];

  block(b, span(LINK, END), [LOW - 0.3, PARAPET - 0.12], [-0.12, 0]);
  block(b, span(END - 0.4, END), [LOW - 0.3, PARAPET - 0.12], [2.3, 2.4]);
  b.use(EDGE);
  block(
    b,
    span(LINK - 0.04, END + 0.04),
    [PARAPET - 0.12, PARAPET],
    [WING - 0.05, 0]
  );
  block(
    b,
    span(END - 0.3, END + 0.04),
    [PARAPET - 0.12, PARAPET],
    [WING - 0.05, 2.44]
  );

  // What joins it to the hall stands back, and is lower.
  b.use(CREAM);
  block(b, span(HALF, LINK), [DOWN, 3.85], [-0.45, 1]);

  // The rest of it, under a flat roof with a thin edge.
  block(b, span(HALF, END - 0.4), [DOWN, LOW - 0.02], [0, REAR]);
  b.use(ROOFING);
  block(b, span(HALF + 1, END - 0.25), [LOW - 0.2, LOW], [0, REAR + 0.16]);

  // The end: a board for posters, and a door beside it.
  const poster = between(place(hand * END, 2.4), place(hand * END, WING));

  const turn = (wide: number, [l, r]: Span): Span =>
    hand > 0 ? [l, r] : [wide - r, wide - l];

  b.use(EDGE);
  poster.block(turn(poster.length, [0.42, 3.02]), [1.2, 3.72], 0.05);
  b.use(0x5e5e5e);
  poster.block(turn(poster.length, [0.48, 2.96]), [1.26, 3.66], 0.055, 0.05);

  const end = between(
    place(hand * (END - 0.4), REAR),
    place(hand * (END - 0.4), 2.4)
  );

  const door = turn(end.length, [4, 5]);
  b.use(DOOR);
  end.block(door, [DOWN, 2.4], 0.03);
  b.use(LINE);

  for (const leaf of [0, 1])
    for (let i = 0; i < 6; i++)
      end.block(
        around(door[0] + 0.25 + leaf * 0.5, 0.17),
        around(0.3 + i * 0.37, 0.12),
        0.045,
        0.03
      );
  b.use(EDGE, 0x606060);
  end.block(
    around((door[0] + door[1]) / 2 - 0.35 * hand, 0.2),
    [2.5, 2.85],
    0.2
  );
}

/** The middle, behind the hall: the old way through to the beach. */
function beach(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, place(-HALF, REAR), place(HALF, REAR));
  const { length } = wall;
  const hole: Opening = { u: [0.35, length - 0.35], y: [0.2, 2.9] };

  b.use(CREAM);
  wall.skin([0, length], [DOWN, 3.9], 0, [hole], -0.25);
  b.use(ROOFING);
  b.quad(
    at(0, 0, 4),
    at(-HALF - 1.1, 3.98, BACK),
    at(HALF + 1.1, 3.98, BACK),
    at(HALF + 1.1, 3.98, REAR + 0.2),
    at(-HALF - 1.1, 3.98, REAR + 0.2)
  );
  b.use(EDGE);
  wall.block([-1.1, length + 1.1], [3.7, 3.98], 0.2, -0.1);

  for (const s of [-1, 1])
    block(
      b,
      s < 0 ? [-HALF - 1.1, -HALF - 1] : [HALF + 1, HALF + 1.1],
      [LOW - 0.1, 3.98],
      [1, REAR + 0.2]
    );

  const n = 6;
  const step = (hole.u[1] - hole.u[0]) / n;
  const start = place(-HALF, REAR);
  const [x, z] = place(HALF, REAR);

  fill(
    b,
    glass,
    {
      at: [start[0], start[1]],
      right: [(x - start[0]) / length, (z - start[1]) / length],
      width: length,
      foot: 0.1,
      roof: [3.9, 3.9],
      deep: 5,
      panes: Array.from({ length: n }, (_, i) => [
        hole.u[0] + step * i,
        hole.u[0] + step * (i + 1),
        hole.y[0],
        hole.y[1],
      ]),
      doors: [],
    },
    { lit: 0.7, seed: 212 }
  );
}

/** What stands in the garden, and the lamps by themselves at each end. */
function garden(b: ModelBuilder) {
  for (const u of [-38.4, 39.2])
    for (const d of [-3.9, 0.2, 4.3]) lamp(b, [u, d], 1.25, 0.98);

  // The paved stage by the east ones.
  const stage = (y: number): Vec[] =>
    [
      [40.4, -5.6],
      [44.4, -5.6],
      [45.4, -2.6],
      [45.6, -0.4],
      [45.3, 1.8],
      [44.4, 4],
      [40.4, 4],
    ].map(([u, d]) => at(u, y, d));

  b.use(PAVING);
  b.loft([stage(DOWN), stage(0.4)]);

  for (const u of [-12.9, 13.2]) {
    b.use(EDGE);
    turned(
      b,
      [u, -6.6],
      [
        [0.42, DOWN],
        [0.42, 0.16],
        [0.24, 0.24],
        [0.2, 0.55],
        [0.36, 0.68],
        [0.74, 0.86],
        [0.78, 0.95],
      ]
    );
    b.use(0x606060);
    turned(
      b,
      [u, -6.6],
      [
        [0.68, 0.94],
        [0.68, 0.96],
      ]
    );
  }

  // Its two signs face away from the hall, taller on the side by the road.
  for (const hand of [-1, 1]) {
    const [u, d] = [hand * 18, -7.4];

    const wall = new Elevation(
      b,
      place(u, d + hand * 0.56),
      place(u, d - hand * 0.56)
    );

    notice(wall, hand > 0);
  }
}

/** A sign of brushed metal on two posts, taller on the right if it's `right`. */
function notice(wall: Elevation, right: boolean) {
  const { b, length } = wall;
  const middle = length / 2;
  const turn = (u: number) => (right ? length - u : u);

  const top: Span[] = [
    [0, 1.93],
    [0.4, 1.87],
    [0.8, 1.79],
    [length, 1.71],
  ];

  const head: Span[] = [[0, 1.3], ...top, [length, 1.3]].map(([u, y]): Span => [
    turn(u),
    y,
  ]);

  b.use(0xa8a8a8);
  wall.shape(head, 0.06, -0.06);
  b.use(0x8a8a8a);
  wall.face(
    head.map(([u, y]) => [u, y, -0.06]),
    [0, 0, -1]
  );
  b.use(0x9c9c9c);
  wall.block([0, length], [DOWN, 0.44], 0.08, -0.08);

  for (const u of [0.1, length - 0.1])
    b.cylinder(wall.at([u, 0.4, 0]), wall.at([u, 1.34, 0]), 0.045);
  b.use(0x7e7e7e);
  wall.block([0.19, length - 0.19], [0.44, 1.27], 0.015, -0.015);
  b.use(DARK);

  const plain = { weight: 0.13, depth: 0.004, flat: true };

  for (const [text, y, size, v] of [
    ["te whare", 1.64, 0.105, 0.062],
    ["whakaaro o", 1.51, 0.105, 0.062],
    ["pito one", 1.38, 0.105, 0.062],
    ["petone", 0.33, 0.09, 0.082],
    ["settlers", 0.22, 0.09, 0.082],
    ["museum", 0.11, 0.09, 0.082],
  ] as const)
    wall.letters(text, [middle, y, v], size, plain);
}

function create() {
  const solid = new ModelBuilder();
  const glass = new PaneBuilder();

  hall(solid, glass);
  wing(solid, 1);
  wing(solid, -1);
  beach(solid, glass);
  garden(solid);

  return { solid: solid.build(), glass: glass.build() };
}

export const petoneSettlers: Civic = {
  id: "petoneSettlers",
  name: "Petone Settlers Museum",
  osm: 212948138,
  site: [1757582.8, 5434081.6, 1.65],
  instead: "building",
  create,
};
