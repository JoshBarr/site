import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { ruled } from "./featherstonParts";
import { around, bar, ends, lights, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Old Wool House, 139 Featherston Street, built in 1955 to Bernard Johns and
// Frank Whitwell's design. It's a front on the council's block. Its three
// bays of windows and the dark slots between them, storey by storey, are
// measured off the council's pictures from the air (2022), as are the small
// steel windows in its bare south side, the two big columns and the shops.
// The shops' own fronts are half hidden there, so their glass is guessed, and
// their boards are left plain.

const WHITE = 0xa4;
const CONCRETE = 0x5e;
const SIDE = 0x74;
const STEEL = 0x48;

const grey = (tone: number) => tone * 0x010101;

/** How far out the bays stand, and the uprights between them. */
const BAY = 0.42;
const FIN = 0.3;

/** The five storeys' window heads, and from one to the next. */
const STOREYS = [26.58, 23.08, 19.58, 16.08, 12.58];
const PITCH = 3.5;

const BAYS: Span[] = [
  [0.3, 2.65],
  [5.2, 7.36],
  [7.44, 9.6],
  [12.15, 14.5],
];

const SLOTS: Span[] = [
  [3.1, 5.2],
  [9.95, 11.7],
];

const FINS: Span[] = [
  [-0.02, 0.3],
  [2.65, 3.1],
  [9.6, 9.95],
  [11.7, 12.15],
  [14.5, 15.6],
];

/** All of the front, and on past the corner to meet the side wall's face. */
const along = ({ length }: Elevation): Span => [0, length + 0.25];

/** One bay of one storey: a hood, its window, a sill and the panel under it. */
function bay(wall: Elevation, glass: PaneBuilder, u: Span, top: number) {
  const { b } = wall;

  b.use(grey(CONCRETE));
  patch(wall, u, [top - PITCH, top - 2.6], BAY);
  wall.glaze(
    glass,
    { u, y: [top - 2.1, top - 0.45] },
    { v: BAY + 0.03, across: 3, lit: 0.35, glow: 0x78 }
  );
  b.use(grey(WHITE));
  wall.block(u, [top - 0.42, top], BAY + 0.3, 0);
  bar(wall, u, [top - 1.34, top - 1.24], BAY + 0.08, BAY);
  wall.block(u, [top - 2.6, top - 2.1], BAY + 0.12, 0);

  for (const at of lights(u, 3, 0.07).slice(1))
    patch(wall, [at[0] - 0.07, at[0]], [top - 2.1, top - 0.45], BAY + 0.07);
}

/** The dark glass between two bays, with thin rails across it. */
function slot(wall: Elevation, glass: PaneBuilder, u: Span, top: number) {
  const { b } = wall;

  wall.glaze(
    glass,
    { u, y: [top - PITCH + 0.85, top - 0.2] },
    { v: 0.08, across: 3, rise: 1.3, lit: 0.3, glow: 0x60 }
  );
  b.use(grey(CONCRETE));
  patch(wall, u, [top - PITCH - 0.35, top - PITCH + 0.87], 0.1);
  b.use(grey(WHITE));

  for (const y of [top - 0.35, top - 1.3, top - 2.2])
    bar(wall, u, [y - 0.05, y + 0.05], 0.2, 0.06);
}

/** The shops and the glass storey over them, behind two big columns. */
function foot(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const run = along(wall);

  for (const u of [
    [0.2, 2.5],
    [3.2, 7.4],
    [7.5, 11.7],
    [12.3, 14.9],
  ] satisfies Span[]) {
    wall.glaze(
      glass,
      { u, y: [5.3, 8.1] },
      { v: 0.08, across: Math.round((u[1] - u[0]) / 1.05), lit: 0.6 }
    );
    wall.glaze(
      glass,
      { u, y: [0.35, 3.1] },
      {
        v: 0.08,
        across: Math.round((u[1] - u[0]) / 1.4),
        lit: 1,
        glow: 0xa8,
      }
    );
    b.use(grey(0x8c));
    wall.block([u[0], u[1]], [3.2, 3.95], 0.16, 0.04);
  }

  b.use(grey(CONCRETE));
  bar(wall, run, [-2, 0.35], 0.1);
  bar(wall, run, [3.95, 5.3], 0.12);
  bar(wall, run, [8.1, 9.1], FIN);

  for (const u of [
    [0, 0.2],
    [14.9, run[1]],
    [7.4, 7.5],
  ] satisfies Span[])
    wall.block(u, [-1, 8.1], 0.14, 0, "upright");

  for (const u of [2.85, 12])
    wall.block(around(u, 0.35), [-1, 8.1], 0.55, 0, "upright");

  // The canopy between them.
  b.use(grey(STEEL));
  wall.block([2.6, 12.25], [4.4, 4.66], 1.2, 0.1);
  b.use(grey(WHITE));
  wall.block([2.55, 12.3], [4.34, 4.72], 1.28, 1.2);
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const run = along(wall);

  for (const top of STOREYS) {
    for (const u of BAYS) bay(wall, glass, u, top);

    for (const u of SLOTS) slot(wall, glass, u, top);
  }

  const y: Span = [STOREYS[4] - PITCH, STOREYS[0] + 0.02];

  b.use(grey(CONCRETE));

  for (const u of FINS) wall.block(u, y, FIN, 0, "upright");

  for (const u of [
    [0.3, 2.65],
    [5.2, 9.6],
    [12.15, 14.5],
  ] satisfies Span[])
    ends(wall, u, [y[0], y[1]], BAY, 0);

  patch(wall, [7.36, 7.44], y, BAY);
  bar(wall, run, [STOREYS[0], 27.62], FIN);
  b.use(grey(WHITE));
  wall.block([-0.05, length], [27.6, 28.24], 0.5, -0.1);
}

/** The bare wall over the low roofs to the south. */
function side(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const holes = [25.75, 22.55, 19.1, 15.7, 12.35].flatMap((y) =>
    [3.95, 6.55, 9.1, 11.65].map((u): Opening => ({
      u: around(u, 0.46),
      y: around(y, 0.68),
    }))
  );

  b.use(grey(SIDE));
  wall.skin([-0.3, length], [-2, 27.62], 0.14, holes);
  b.use(grey(WHITE));
  wall.block([-0.4, length], [27.6, 28.24], 0.24, -0.1);

  for (const hole of holes)
    wall.glaze(glass, hole, { v: 0.07, across: 2, lit: 0.25, glow: 0x70 });
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const street = new Elevation(b, [-8.6, -14.4], [-14.9, -0.35]);
  front(street, glass);
  foot(street, glass);
  side(ruled(b, [-14.9, -0.4], [-0.4, 6], 0, 0.06), glass);

  return { solid: b.build(), glass: glass.build() };
}

export const oldWoolHouse: Civic = {
  id: "old-wool-house",
  name: "Old Wool House",
  osm: 431333860,
  site: [1748836.3, 5428271.6, 1.4],
  create: build,
};
