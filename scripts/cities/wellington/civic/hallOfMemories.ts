import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Hall of Memories of 1964, against the back of the Carillon: a long low
// room with a strip of windows down each side, and a taller porch at its far
// end, which is level with the ground there.
//
// It's all here, as the council's block for the tower had this in it too, and
// went when that did. The plan and heights are that block's. The windows, the
// fins between them and the ribbed canopy are off the council's photos of 2025,
// from above. No photo from the ground turned up, so what's under the canopy is
// a guess: doors in a plain recess.
//
// It's on the Carillon's axes: u runs from the north-west, and v away from it.

const TURN = (23.7 * Math.PI) / 180;

/** Under the ground, which falls toward the tower. */
const DOWN = -6.6;

/** The ground at the porch, and the tops of the aisles, the hall and the porch. */
const FLOOR = 3.3;
const AISLE = 4.6;
const EAVES = 6.96;
const HEAD = 8.04;

/** From the tower to the porch, and the porch's front. */
const NEAR = -14.95;
const PORCH = 1.75;
const FRONT = 5;

/** The hall's walls, and the aisles', either side. */
const HALL: Span = [-4.5, 4.75];
const AISLES: Span = [-6, 6.3];

// Greys.
const STONE = 0x9c9c9c;
const PALE = 0xb8b8b8;
const ROOFING = 0x626262;
const COPPER = 0x868686;
const SHADE = 0x4c4c4c;
const TIMBER = 0x5a5a5a;
const LOW = 0x0e0e0e;

const at = (u: number, y: number, v: number): Vec => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  y,
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

const place = (u: number, v: number): Place => {
  const [x, , z] = at(u, 0, v);

  return [x, z];
};

/** A block on the plan, u, y and v, with no underside. */
function block(b: ModelBuilder, u: Span, [low, high]: Span, v: Span) {
  const loop = (y: number): Vec[] => [
    at(u[0], y, v[0]),
    at(u[1], y, v[0]),
    at(u[1], y, v[1]),
    at(u[0], y, v[1]),
  ];

  const top = loop(high);
  b.loft([loop(low), top], { caps: false });
  b.polygon(at((u[0] + u[1]) / 2, low, (v[0] + v[1]) / 2), top);
}

/** The long room, its low roof, and the windows and fins down its sides. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  b.use(STONE, LOW);
  block(b, AISLES, [DOWN, AISLE], [-13.85, 2.1]);
  block(b, HALL, [DOWN, EAVES], [NEAR, PORCH]);

  // A gutter each side of the roof, which is behind it.
  b.use(ROOFING);
  const ridge = 0.12;

  for (const [eave, side] of [
    [-4.1, -1],
    [4.35, 1],
  ]) {
    b.quad(
      at(ridge, 0, -6),
      at(eave, 6.98, NEAR + 1),
      at(ridge, 7.68, NEAR + 1),
      at(ridge, 7.68, PORCH),
      at(eave, 6.98, PORCH)
    );
    // Seams across it.
    b.use(0x585858);

    for (let v = -13.2; v < PORCH; v += 0.75)
      b.quad(
        at(ridge, 0, v),
        at(eave, 7, v),
        at(ridge, 7.7, v),
        at(ridge, 7.7, v + 0.05),
        at(eave, 7, v + 0.05)
      );

    b.use(PALE);
    const edge = side < 0 ? HALL[0] : HALL[1];
    block(
      b,
      side < 0 ? [edge - 0.06, eave] : [eave, edge + 0.06],
      [6.7, 7.05],
      [NEAR + 1, PORCH]
    );
    b.use(ROOFING);
  }

  for (const [e, first] of [
    [new Elevation(b, place(HALL[1], PORCH), place(HALL[1], NEAR)), 0] as const,
    [
      new Elevation(b, place(HALL[0], NEAR), place(HALL[0], PORCH)),
      1.1,
    ] as const,
  ]) {
    const strip: Span = [first + 0.3, first + 15.3];
    const n = 11;
    const wide = (strip[1] - strip[0]) / n;

    for (let i = 0; i < n; i++) {
      const u: Span = [strip[0] + wide * i, strip[0] + wide * (i + 1)];
      e.glaze(
        glass,
        { u, y: [AISLE + 0.05, 5.75] },
        { across: 1, lit: 1, glow: 0x60, seed: 3 + i }
      );
    }

    // White fins in pairs, out over the sloping copper of the alcoves.
    const reach = first ? 1.35 : 1.4;

    for (let i = 0; i < 6; i++)
      for (const step of [-0.32, 0.32]) {
        const u = strip[0] + 1 + i * 2.62 + step;
        b.use(0xc4c4c4, LOW);
        b.loft(
          [u - 0.09, u + 0.09].map((k) => [
            e.at([k, AISLE - 0.02, 0]),
            e.at([k, AISLE - 0.02, reach]),
            e.at([k, AISLE + 0.28, reach]),
            e.at([k, 5.85, 0.05]),
          ])
        );
      }

    b.use(COPPER);
    e.moulding(strip, [
      [reach + 0.02, AISLE],
      [reach + 0.02, AISLE + 0.12],
      [0.02, AISLE + 0.34],
    ]);
    b.use(PALE, LOW);
    e.block([strip[0] - 0.3, strip[1] + 0.2], [5.75, 6], 0.16);
    e.block([strip[0] - 0.3, strip[1] + 0.2], [6.55, 6.72], 0.1);
  }

  // The aisles' walls, a course at the head and one lower.
  for (const e of [
    new Elevation(b, place(AISLES[1], 2.1), place(AISLES[1], -13.85)),
    new Elevation(b, place(AISLES[0], -13.85), place(AISLES[0], 2.1)),
  ]) {
    b.use(PALE, LOW);
    e.block([0, e.length], [AISLE - 0.3, AISLE + 0.03], 0.1);
    b.use(0x8c8c8c, LOW);

    for (let y = -2; y < 4; y += 0.9)
      e.block([0, e.length], [y, y + 0.05], 0.03, 0, "upright");
  }
}

/** The taller end: its hipped roof, two low wings, and the canopy. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const [l, r] = [-4.6, 4.95];
  b.use(STONE, LOW);
  // Each side of the recess, over it and behind it.
  const [west, east] = [-2.55, 2.75];
  const lintel = 5.35;
  block(b, [l, r], [DOWN, HEAD], [PORCH, FRONT - 1.1]);
  block(b, [l, west], [DOWN, HEAD], [FRONT - 1.1, FRONT]);
  block(b, [east, r], [DOWN, HEAD], [FRONT - 1.1, FRONT]);
  block(b, [west, east], [lintel, HEAD], [FRONT - 1.1, FRONT]);
  b.use(SHADE, 0x202020);
  b.quad(
    at(0, 9, 4),
    at(west, lintel, FRONT - 1.1),
    at(east, lintel, FRONT - 1.1),
    at(east, lintel, FRONT),
    at(west, lintel, FRONT)
  );

  b.use(ROOFING);
  b.loft(
    [
      [HEAD, -0.12],
      [HEAD + 0.09, -0.12],
      [HEAD + 0.28, 1.5],
    ].map(([y, inset]) => [
      at(l + inset, y, PORCH + inset),
      at(r - inset, y, PORCH + inset),
      at(r - inset, y, FRONT - inset),
      at(l + inset, y, FRONT - inset),
    ])
  );

  // The wings, whose flat roofs are below their parapets.
  for (const [p, q] of [
    [AISLES[0], l],
    [r, AISLES[1]],
  ]) {
    b.use(STONE, LOW);
    block(b, [p, q], [DOWN, 5.85], [2, FRONT]);
    b.use(PALE, LOW);
    const outer: Span = p < 0 ? [p - 0.03, p + 0.24] : [q - 0.24, q + 0.03];
    block(b, outer, [5.8, 6.16], [2, FRONT]);
    block(b, [p, q], [5.8, 6.16], [FRONT - 0.3, FRONT + 0.03]);
    block(b, [p, q], [5.8, 6.16], [2, 2.3]);
  }

  const front = new Elevation(b, place(0, FRONT), place(1, FRONT));

  // A slot of glass where each wing meets the porch.
  for (const u of [
    [-5, -4.66],
    [5, 5.36],
  ] satisfies Span[])
    front.glaze(glass, { u, y: [FLOOR - 0.4, 5.25] }, { across: 1, lit: 1 });

  const back = new Elevation(b, place(0, FRONT - 1.1), place(1, FRONT - 1.1));
  b.use(TIMBER, 0x141414);

  for (const u of [-1.05, 0.13])
    back.block([u, u + 1.12], [FLOOR - 0.6, 5.1], 0.08);

  for (const u of [
    [-2.4, -1.2],
    [1.4, 2.6],
  ] satisfies Span[])
    back.glaze(glass, { u, y: [FLOOR - 0.4, 5.1] }, { lit: 1, glow: 0x70 });
  b.use(0x808080, 0xffffff);
  back.block([-1.6, 1.8], [5.27, 5.33], 0.5, 0.42);

  canopy(b, front);

  // Small windows in the ends of the porch and the wings.
  const [se, nw] = [
    new Elevation(b, place(r, FRONT), place(r, PORCH)),
    new Elevation(b, place(l, PORCH), place(l, FRONT)),
  ];

  se.glaze(glass, { u: [1, 2.1], y: [6.45, 7.6] });
  nw.glaze(glass, { u: [1.1, 2], y: [6.6, 7.6] });
  const wing = new Elevation(b, place(AISLES[1], FRONT), place(AISLES[1], 2));

  for (const u of [
    [0.8, 1.2],
    [1.5, 2.1],
  ] satisfies Span[])
    wing.glaze(glass, { u, y: [4.75, 5.7] }, { across: 1 });
  const other = new Elevation(b, place(AISLES[0], 2), place(AISLES[0], FRONT));
  other.glaze(glass, { u: [0.9, 1.9], y: [4.75, 5.65] });
}

/** Concrete, round at its corners, on ribs with the sky between them. */
function canopy(b: ModelBuilder, e: Elevation) {
  const [half, out, round, middle] = [2.95, 1.42, 0.9, 0.08];
  const [low, high] = [5.5, 6];

  const line = (inset: number) => {
    const corner = (side: number) =>
      Array.from({ length: 6 }, (_, i): Span => {
        const angle = (i / 5) * (Math.PI / 2);

        return [
          middle + side * (half - round + Math.cos(angle) * (round - inset)),
          out - round + Math.sin(angle) * (round - inset),
        ];
      });

    const start: Span = [middle - half + inset, 0];
    const end: Span = [middle + half - inset, 0];

    return [start, ...corner(-1), ...corner(1).reverse(), end];
  };

  const [outer, inner] = [line(0), line(0.28)];
  b.use(0xacacac, 0x1c1c1c);
  b.loft(
    outer.map(([u, v], i) => [
      e.at([u, low, v]),
      e.at([u, high, v]),
      e.at([inner[i][0], high, inner[i][1]]),
      e.at([inner[i][0], low, inner[i][1]]),
    ])
  );

  for (let i = 0; i < 10; i++) {
    const u = middle - 2.25 + i * 0.5;
    e.block([u - 0.07, u + 0.07], [low + 0.1, high - 0.02], out - 0.24, 0);
  }
}

/** A long bed in the forecourt, with a low wall round it. */
function planter(b: ModelBuilder) {
  const [u, v]: Span[] = [
    [-6.4, 7.1],
    [9.4, 12],
  ];

  b.use(0x8a8a8a);

  for (const [p, q] of [
    [u, [v[0], v[0] + 0.25]],
    [u, [v[1] - 0.25, v[1]]],
    [[u[0], u[0] + 0.25], v],
    [[u[1] - 0.25, u[1]], v],
  ] satisfies [Span, Span][])
    block(b, p, [2.4, 4.15], q);
  b.use(0x5c5c5c);
  block(b, [u[0] + 0.2, u[1] - 0.2], [2.4, 4], [v[0] + 0.2, v[1] - 0.2]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  hall(b, glass);
  porch(b, glass);
  planter(b);

  return { solid: b.build(), glass: glass.build() };
}

export const hallOfMemories: Civic = {
  id: "hallOfMemories",
  name: "Hall of Memories",
  osm: 1009561600,
  site: [1748779, 5426511.3, 30.4],
  instead: "building",
  create,
};
