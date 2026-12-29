import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Court of Appeal: a pale concrete box with a deep parapet, thin fins and
// full height columns in front of its glass, and two low pools by the street
// door.
//
// No clear photo of it from the street turned up, so this is all off the
// council's photos of each side of 2022, taken with scaffolding on two of
// them, and LINZ's aerial photo of 2025. How far the fins, panels and the bay
// at the back stand out is guessed, and so is the inside of the bay.

const CONCRETE = 0x9e9e9e;
const WALL = 0x7c7c7c;
const PANEL = 0x8c8c8c;
const DULL = 0x6e6e6e;
const BASE = 0x848484;
const JOINT = 0x5a5a5a;
const WATER = 0x5e5e5e;

/** A side, metres along the council's photo of it from its left. */
interface Side {
  right: Place;
  from: number;
  /** How far its wall is from the middle of the site. */
  out: number;
}

const WEST: Side = { right: [-0.0546891, 0.9985034], from: 15.763, out: 10.1 };
const NORTH: Side = { right: [-0.9986074, -0.0527559], from: 31.42, out: 14.2 };
const SOUTH: Side = { right: [0.9986473, 0.0519961], from: 10.318, out: 19.9 };
const EAST: Side = { right: [0.0477821, -0.9988578], from: 20.018, out: 31.5 };

function side(b: ModelBuilder, { right, from, out }: Side) {
  const at = (s: number): Place => [
    right[0] * (s - from) - right[1] * out,
    right[1] * (s - from) + right[0] * out,
  ];

  return new Elevation(b, at(0), at(10));
}

/** An upright strip, `wide` m over, in the middle of nothing but glass. */
function upright(
  e: Elevation,
  u: number,
  wide: number,
  height: Span,
  v: number
) {
  e.block([u - wide / 2, u + wide / 2], height, v, 0, "upright");
}

/** The panels under a row of windows, each a little in from the next. */
function panels(e: Elevation, edges: number[], height: Span, v: number) {
  for (let i = 1; i < edges.length; i++)
    e.block([edges[i - 1] + 0.13, edges[i] - 0.13], height, v);
}

function west(b: ModelBuilder) {
  const e = side(b, WEST);
  const columns = [4.3, 8.35, 12.5, 16.55, 20.65, 24.7, 28.8, 32.85];
  const fins = [2.25, 6.4, 10.45, 14.5, 18.6, 22.65, 26.75, 30.85];

  b.use(CONCRETE);

  for (const u of columns) upright(e, u, 0.4, [0.3, 10.6], 0.5);

  for (const u of fins) {
    upright(e, u, 0.14, [7.5, 10.6], 0.4);
    // It widens down the panels, to a blunt foot.
    e.block([u - 0.11, u + 0.11], [5.9, 7.5], 0.42);
  }

  b.use(PANEL);

  panels(
    e,
    [...columns, ...fins, 34.9].toSorted((p, q) => p - q),
    [5.92, 8.38],
    0.16
  );

  b.use(BASE);
  e.block([1.6, 35.5], [-0.6, 1.45], 0.12);

  // Its parapet has no windows, and the city's guesses it some.
  b.use(WALL);
  e.block([1.36, 35.84], [10.7, 13.38], 0.25);
}

function north(b: ModelBuilder) {
  const e = side(b, NORTH);
  const columns = [22.75, 26.7, 30.75, 34.8, 38.9, 41.25];
  const fins = [24.65, 28.7, 32.8, 36.85];

  // The blank half, then the half with windows.
  b.use(WALL);
  e.block([12, 22.5], [3.7, 10.1], 0.06);
  b.use(CONCRETE);

  for (const u of columns) upright(e, u, 0.46, [3.7, 10.6], 0.5);

  for (const u of fins) upright(e, u, 0.2, [5.85, 10.6], 0.42);

  b.use(PANEL);

  panels(
    e,
    [...columns, ...fins].toSorted((p, q) => p - q),
    [5.8, 8.4],
    0.18
  );

  b.use(JOINT);

  for (const u of [15.6, 19.1])
    e.face(
      [
        [u, 3.7, 0.08],
        [u + 0.06, 3.7, 0.08],
        [u + 0.06, 10.1, 0.08],
        [u, 10.1, 0.08],
      ],
      [0, 0, 1]
    );
}

function south(b: ModelBuilder) {
  const e = side(b, SOUTH);

  b.use(CONCRETE);

  for (const u of [0.45, 3, 5.2]) upright(e, u, 0.32, [0.6, 10.6], 0.4);

  for (const u of [29.55, 31.4, 33.4, 35.4, 37.45, 39.6])
    upright(e, u, 0.18, [6.1, 10.6], 0.36);
  e.block([23.6, 39.75], [5.45, 6.1], 0.3);

  b.use(PANEL);
  panels(e, [0.45, 3, 5.2], [6.1, 8.4], 0.16);
  panels(e, [29.55, 31.4, 33.4, 35.4, 37.45, 39.6], [7.3, 9.9], 0.16);
  b.use(JOINT);

  for (const u of [9.4, 18.5, 22, 25.7])
    e.face(
      [
        [u, 0, 0.03],
        [u + 0.06, 0, 0.03],
        [u + 0.06, 10.6, 0.03],
        [u, 10.6, 0.03],
      ],
      [0, 0, 1]
    );
}

function east(b: ModelBuilder, glass: PaneBuilder) {
  const e = side(b, EAST);
  const bay: Span = [15.65, 22.65];

  // The band between its floors, and the bay that stands forward of it.
  b.use(DULL);
  e.block([0.3, bay[0]], [4.95, 7.35], 0.12);
  e.block([bay[1], 34.8], [4.95, 7.35], 0.12);
  b.use(CONCRETE);

  for (const u of [3.25, 7.05, 10.95, 14.9, 26.8, 30.7, 34.7])
    upright(e, u, 0.16, [0.6, 10.6], 0.25);
  e.block(bay, [0, 10.9], 1);
  b.use(DULL);
  e.block(bay, [5.05, 7.45], 1.06, 1);

  for (const y of [
    [2.35, 5],
    [7.5, 10.35],
  ] satisfies Span[])
    e.glaze(
      glass,
      { u: [bay[0] + 0.2, bay[1] - 0.2], y },
      {
        v: 1.08,
        across: 4,
        lit: 1,
        glow: 0x60,
      }
    );
}

/** The pools either side of the street door, each in two with a rim round. */
function pools(b: ModelBuilder) {
  const e = side(b, WEST);
  const [near, far] = [1.2, 8.05];

  for (const [l, r] of [
    [4.25, 8.35],
    [16.4, 20.76],
  ]) {
    b.use(WATER);
    e.face(
      [
        [l, 0.73, near],
        [r, 0.73, near],
        [r, 0.73, far],
        [l, 0.73, far],
      ],
      [0, 1, 0]
    );
    b.use(CONCRETE);

    for (const v of [near + 0.3, (near + far) / 2 + 0.15, far])
      e.block([l, r], [0.5, 0.86], v, v - 0.3);

    for (const u of [l, r - 0.3]) e.block([u, u + 0.3], [0.5, 0.86], far, near);
  }
}

export const courtOfAppeal: Civic = {
  id: "courtOfAppeal",
  name: "Court of Appeal",
  osm: 258589524,
  site: [1748913.3, 5428944.5, 13],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    west(b);
    north(b);
    south(b);
    east(b, glass);
    pools(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
