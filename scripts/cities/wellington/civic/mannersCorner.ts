import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops, turned, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { allGlass, pierced, steel } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { Panes } from "./quayParts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The commercial building of 1906 by the corner of Manners and Cuba Streets:
// a narrow pale plaster front with three windows to each of its two storeys,
// between a heavy cornice at the top and another half way, over a kebab shop.
//
// The council's block is behind it, with its roof. The lower storey, the
// verandah and its board are off a street photo by Alixun of April 2025. The
// upper storey was only seen in the council's aerial photos (2022): the little
// columns by its windows and the discs on them are there, but not their detail.
//
// Guessed: the shop itself, which is in shade, and how far the ledges go out.

const CREAM = 0xaeaeae;
const TRIM = 0xb8b8b8;
const SHADED = 0x909090;
const FRAME = 0x7c7c7c;
const DARK = 0x444444;

const FACE = 0.42;
const GLASS = 0.1;
const LENGTH = 7.67;

const MIDDLE_LEDGE = 7.66;
const CORNICE = 11.3;
const TOP = 12.72;

/** The plain strips at the two ends, and what's between them. */
const LEFT: Span = [0, 0.68];
const RIGHT: Span = [6.6, 7.3];
const BETWEEN: Span = [0.62, 6.66];

const foot = (u: number) => -0.45 - 0.01 * u;

const UPPER = [1.77, 3.66, 5.6].map((u): Opening => ({
  u: around(u, 0.36),
  y: [8.4, 10.42],
  rise: 0.36,
}));

const LOWER = [1.86, 3.76, 5.68].map((u): Opening => ({
  u: around(u, 0.48),
  y: [4.98, 7.02],
}));

function windows(front: Elevation, glass: Panes) {
  const { b } = front;

  for (const [holes, meet] of [
    [LOWER, 0.66],
    [UPPER, 0.5],
  ] as const)
    for (const hole of holes) {
      const { u, y } = hole;
      const at = y[0] + (y[1] - y[0]) * meet;
      steel(front, glass, hole, { v: GLASS, grid: [1, 1], lit: 0.5 });
      b.use(FRAME);

      for (const side of [u[0] + 0.035, u[1] - 0.035])
        patch(front, around(side, 0.035), y, GLASS + 0.025);

      for (const line of [y[0] + 0.035, at, y[1] - 0.035])
        patch(front, u, around(line, 0.035), GLASS + 0.025);
    }

  // Under each lower window, a block with a grille in it.
  for (const { u } of LOWER) {
    const wide: Span = [u[0] - 0.1, u[1] + 0.1];
    b.use(TRIM);
    front.block(wide, [4.42, 4.98], FACE + 0.09, FACE);
    b.use(DARK);
    patch(front, [u[0] + 0.1, u[1] - 0.1], [4.56, 4.76], FACE + 0.1);
    b.use(SHADED);
    front.row([u[0] + 0.1, u[1] - 0.1], [4.56, 4.76], FACE + 0.11, 0.16, 0.03);
  }
}

/** Each upper window stands between two little columns, a shell over it. */
function shrines(front: Elevation) {
  const { b } = front;

  for (const { u } of UPPER) {
    const middle = (u[0] + u[1]) / 2;
    b.use(TRIM);
    front.block([u[0] - 0.42, u[1] + 0.42], [8.18, 8.4], FACE + 0.16, GLASS);

    for (const side of [-1, 1]) {
      const at = middle + side * 0.56;
      b.use(TRIM);
      front.block(around(at, 0.15), [8.4, 8.56], FACE + 0.15, FACE);
      b.use(SHADED);
      turned(
        front,
        [at, FACE],
        [
          [8.56, 0.11],
          [9.66, 0.095],
        ]
      );
      b.use(TRIM);
      front.block(around(at, 0.15), [9.66, 9.8], FACE + 0.16, FACE);
      front.disc(at, 9.96, 0.17, FACE + 0.1, { sides: 9, back: FACE });
    }

    front.band(
      [-1, -0.62, 0, 0.62, 1].map((t): Span => [
        middle + t * 0.4,
        10.08 + Math.sqrt(1 - t * t) * 0.38,
      ]),
      0.13,
      FACE + 0.1,
      FACE
    );
    front.disc(middle, 10.68, 0.16, FACE + 0.2, { sides: 9, back: FACE });
  }
}

/** A cornice between the two end strips, dark in under it. */
function ledge(front: Elevation, y: number, out: number, tall: number) {
  const { b } = front;
  b.use(SHADED);
  patch(front, BETWEEN, [y - 0.26, y], FACE + 0.012);
  b.use(TRIM);
  front.moulding(BETWEEN, [
    [FACE, y - 0.04],
    [FACE + out * 0.7, y],
    [FACE + out * 0.74, y + tall * 0.35],
    [FACE + out, y + tall * 0.7],
    [FACE + out, y + tall],
    [FACE, y + tall + 0.08],
  ]);
}

function crown(front: Elevation) {
  const { b } = front;
  ledge(front, MIDDLE_LEDGE, 0.48, 0.34);
  ledge(front, CORNICE, 0.55, 0.42);
  b.use(TRIM);

  // The end strips go up past both, each with a cap of its own.
  for (const u of [LEFT, RIGHT]) {
    front.block(u, [4.1, TOP + 0.16], FACE + 0.1, 0, "upright");
    front.block(
      [u[0] - 0.05, u[1] + 0.05],
      [TOP + 0.06, TOP + 0.22],
      FACE + 0.18,
      -0.3
    );

    for (const y of [MIDDLE_LEDGE + 0.1, CORNICE + 0.12])
      front.block([u[0] - 0.02, u[1] + 0.02], [y, y + 0.2], FACE + 0.2, FACE);
  }

  front.block(BETWEEN, [TOP - 0.16, TOP], FACE + 0.08, -0.3);
  bar(front, [0, LENGTH], [4.06, 4.2], FACE + 0.12, FACE);

  // The rainwater pipe in the slot by the taller building next door.
  b.use(FRAME);
  front.block([7.44, 7.54], [4.1, TOP - 0.2], FACE + 0.12, FACE, "upright");
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  shops(
    front,
    glass,
    [
      { span: [0.3, 3.5], door: [2.3, 3.4], seed: 4 },
      { span: [3.9, 6], seed: 9 },
      { span: [6.4, 7.35], door: [6.4, 7.35], seed: 12 },
    ],
    { foot, top: 2.5, v: FACE, tone: 0x585858, frame: DARK, riser: 0.6 }
  );
  b.use(CREAM);
  patch(front, [0, LENGTH], [2.8, 4.1], FACE);

  const out = 3.36;

  verandah(front, [-0.04, 7.26], {
    out,
    edge: [3.02, 3.94],
    soffit: 3.24,
    from: FACE,
    board: 0x9c9c9c,
    top: 0x8a8a8a,
    rods: [
      [1.3, 4.6],
      [4.5, 4.6],
      [7, 4.6],
    ],
    lamps: [1.6, 4, 6.2],
  });

  // Its board, left plain, and dark panels that had pictures of food.
  const v = out + 0.062;
  b.use(0xc4c4c4);
  patch(front, [2.05, 4.5], [3.05, 3.91], v);

  for (const u of [1.1, 5.05, 5.75, 6.4, 6.98]) {
    b.use(DARK);
    patch(front, around(u, 0.27), [3.12, 3.8], v);
    b.use(SHADED);
    front.disc(u, 3.46, 0.21, v + 0.01, { sides: 9 });
  }
}

function create() {
  const b = new ModelBuilder();
  const shown = new PaneBuilder();
  const glass = new Panes();
  const front = new Elevation(b, [17.13, -15.21], [11.35, -20.27]);

  b.use(CREAM);
  pierced(
    front,
    [0, LENGTH],
    [4.05, TOP],
    FACE,
    [...LOWER, ...UPPER],
    GLASS - 0.03
  );
  ends(front, [0, LENGTH], [-1, TOP], FACE);
  windows(front, glass);
  shrines(front);
  crown(front);
  street(front, shown);

  return { solid: b.build(), glass: allGlass(shown, glass) };
}

export const mannersCorner: Civic = {
  id: "manners-corner",
  name: "Commercial building of 1906, Manners Street",
  osm: 467691215,
  site: [1748728.1, 5427401.9, 4.8],
  create,
};
