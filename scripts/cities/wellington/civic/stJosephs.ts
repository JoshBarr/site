import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { around, cross, ledge, pane, pointed } from "./stMaryOfTheAngels";
import type { Civic } from "./types";

// St Joseph's in Mount Victoria, by Studio Pacific, opened in 2004: curved
// walls of precast concrete with a net of long lenses cast into them, flat
// walls of cedar boards behind, a tall chapel with a strip of coloured glass
// up its round side, and thin steel crosses on its roof and on the church.
//
// The council's 2022 model has the walls and roofs, and the pergola over the
// deck as a solid block, which is taken out. The rest is set out in metres on
// its photos of each side, with the shapes from the architects' own photos.
// The lenses are a little taller than in life, so that they're fewer. How far
// things stand out is a guess, and the hall's round wall is left as it was.

const CONCRETE = 0x9a9a9a;
const GROOVE = 0x7a7a7a;
const PLAIN = 0x949494;
const PALE = 0xbcbcbc;
const PALE_GROOVE = 0x949494;
const CEDAR = 0x545454;
const SEAM = 0x424242;
const BATTEN = 0x5c5c5c;
const CAP = 0x868686;
const STEEL = 0x4a4a4a;
const POST = 0xa6a6a6;
const DECK = 0x929292;
const GLASS = 0x404040;
const FOYER = 0x707070;

/** The net of lenses cast into a panel: rows of waves, each against the next. */
function lenses(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  tint: number,
  every = 0.42
) {
  const count = Math.max(1, Math.round((r - l) / 0.85));
  const wide = (r - l) / count;
  const rows = Math.floor((high - low) / every);
  const deep = every * 0.44;
  wall.b.use(tint);

  for (let row = 0; row < rows; row++) {
    const middle = low + every * (row + 0.5);

    const line: Span[] = [[l, middle]];

    for (let i = 0; i < count; i++) {
      const bulge = (i + row) % 2 ? deep : -deep;

      for (const [along, part] of [
        [0.2, 0.68],
        [0.5, 1],
        [0.8, 0.68],
      ])
        line.push([l + wide * (i + along), middle + bulge * part]);
    }

    line.push([r, middle]);

    for (let i = 1; i < line.length; i++) {
      const [[u, y], [p, q]] = [line[i - 1], line[i]];
      wall.face(
        [
          [u, y - 0.022, 0.055],
          [p, q - 0.022, 0.055],
          [p, q + 0.022, 0.055],
          [u, y + 0.022, 0.055],
        ],
        [0, 0, 1]
      );
    }
  }
}

interface Finish {
  tint: number;
  groove?: number;
  /** Where the net of lenses starts, as none are seen under the ground. */
  ground?: number;
}

/** A curved wall, one flat panel after another, with a metal cap. */
function curved(
  b: ModelBuilder,
  corners: readonly Place[],
  [low, high]: Span,
  { tint, groove, ground = low }: Finish
) {
  for (let i = 1; i < corners.length; i++) {
    const wall = new Elevation(b, corners[i - 1], corners[i]);
    const wide = wall.length;
    b.use(tint);
    wall.skin([0, wide], [low, high], 0.03, []);

    if (groove) {
      const inset = Math.min(0.12, wide * 0.08);
      lenses(wall, [inset, wide - inset], [ground, high - 0.25], groove);
    }

    // The joint between two panels.
    b.use(groove ?? GROOVE);
    wall.skin([wide - 0.035, wide], [low, high], 0.05, []);
    b.use(CAP);
    ledge(wall, [-0.04, wide + 0.04], [high - 0.06, high + 0.1], 0.1, -0.3);
  }
}

/** Cedar boards, with a batten every metre or so. */
function cedar(wall: Elevation, [l, r]: Span, [low, high]: Span, every = 1.05) {
  const { b } = wall;
  b.use(CEDAR);
  wall.skin([l, r], [low, high], 0.03, []);
  b.use(SEAM);

  for (let y = low + 0.3; y < high - 0.1; y += 0.3)
    wall.skin([l, r], [y, y + 0.045], 0.05, []);
  b.use(BATTEN);
  const count = Math.round((r - l) / every);

  for (let i = 0; i <= count; i++) {
    const u = l + 0.05 + ((r - l - 0.1) * i) / count;
    wall.block(around(u, 0.035), [low, high], 0.1, 0.03, "upright");
  }
}

/** The church: its round side in two parts, and its boarded flat ones. */
function church(b: ModelBuilder) {
  const net = { tint: CONCRETE, groove: GROOVE };

  curved(
    b,
    [
      [-7.2, 14.75],
      [-3.9, 15.9],
      [-2.1, 16.4],
      [1.6, 16.73],
      [6, 16.4],
      [7.3, 16.02],
    ],
    [-1.5, 7.75],
    { ...net, ground: -0.5 }
  );
  curved(
    b,
    [
      [12.32, 14.12],
      [14.6, 12.92],
      [16.2, 11.7],
      [17.93, 10.1],
      [19.9, 7.8],
      [21.23, 5.6],
      [22.5, 3.22],
    ],
    [-1, 7.74],
    { ...net, ground: 0.35 }
  );

  // Between them, plain, and stepped out: the wall with the cross on it.
  const step: Place[] = [
    [7.3, 16.02],
    [7.7, 16.92],
    [9.4, 16.42],
    [10.8, 15.82],
    [12.5, 14.92],
    [12.3, 14.1],
  ];

  curved(b, step, [-1.5, 8.05], { tint: PLAIN });

  const front = new Elevation(b, [7.7, 16.92], [12.5, 14.92]);
  b.use(STEEL);
  front.block(around(3.32, 0.075), [-1, 7.95], 0.5, 0.36);
  front.block([0.2, 5], [5.75, 5.9], 0.5, 0.36);

  for (const u of [0.9, 4.4])
    front.block(around(u, 0.03), [5.79, 5.85], 0.36, 0.05);

  // The boarded wall along the deck, and the one over the lobby's roof.
  const north = new Elevation(b, [22.5, 3.3], [1.9, -5.9]);
  cedar(north, [0.3, 14.4], [0.9, 7.35]);
  cedar(north, [14.4, 22.4], [4.2, 7.35]);

  const west = new Elevation(b, [1.9, -5.9], [-5.9, 11.9]);
  cedar(west, [0.1, 11.65], [4.2, 7.35]);
  cedar(west, [11.65, 19.4], [3.95, 7.35]);
  b.use(CAP);

  for (const wall of [north, west])
    ledge(wall, [0, wall.length], [7.32, 7.56], 0.3, -0.1);

  // A door in the boards, and two downpipes.
  b.use(SEAM);
  north.block([10.2, 11.2], [0.95, 3.15], 0.11, 0.03);
  b.use(0x5e5e5e);

  for (const u of [0.5, 14.1])
    north.block(around(u, 0.05), [0.9, 7.35], 0.2, 0.1, "upright");
}

/** The tall chapel, its coloured glass, and the cross on its roof. */
function chapel(b: ModelBuilder) {
  curved(
    b,
    [
      [3, -18.62],
      [1.2, -19.2],
      [-0.5, -19.45],
      [-2.6, -19.12],
      [-4.7, -18.12],
      [-6.7, -16.12],
      [-7.4, -14.8],
    ],
    [-2.6, 12.95],
    { tint: 0xa6a6a6 }
  );

  // The strip of glass, by the joint of two panels. Its pattern's red, black
  // and white: here only light and dark.
  const strip = new Elevation(b, [-2.6, -19.12], [-4.7, -18.12]);
  b.use(GLASS, 0x3a3a3a);
  strip.skin([0.02, 0.9], [1.2, 12.85], 0.05, []);

  for (let i = 0; i < 13; i++) {
    const y = 1.3 + i * 0.89;
    const [l, r]: Span = i % 3 === 1 ? [0.08, 0.5] : [0.36, 0.84];
    b.use(i % 2 ? 0xa8a8a8 : 0x6c6c6c, i % 2 ? 0xa0a0a0 : 0x606060);
    strip.skin([l, r], [y, y + 0.62], 0.07, []);
    b.use(0x8a8a8a, 0x787878);
    strip.skin([0.08, 0.84], [y + 0.67, y + 0.82], 0.07, []);
  }

  b.use(CAP);

  for (const u of [0, 0.92])
    strip.block(around(u, 0.035), [1.2, 12.9], 0.12, 0, "upright");

  // Its two boarded walls, and the roof's edge over them.
  const south = new Elevation(b, [-7, -14.6], [-0.1, -11.5]);
  const east = new Elevation(b, [-0.1, -11.5], [2.93, -18.4]);
  cedar(south, [0.1, 7.56], [4.2, 12.4]);
  cedar(east, [0, 3.3], [4.2, 12.4]);
  cedar(east, [3.3, 7.35], [-2.2, 12.4]);
  b.use(STEEL);

  for (const wall of [south, east])
    ledge(wall, [-0.3, wall.length + 0.1], [12.38, 12.72], 0.34, -0.1);

  // A lancet from the old church, set in a sheet of glass.
  b.use(0x626262, 0x222222);
  east.skin(around(5.9, 0.52), [2.5, 5.95], 0.12, []);
  b.use(STEEL);
  pane(east, pointed(5.9, 0.37, [2.75, 5.6], 0.6), 0.14);
  b.use(GLASS, 0x5c5c5c);
  pane(east, pointed(5.9, 0.29, [2.85, 5.45], 0.48), 0.16);

  b.use(STEEL);
  cross(east, [4.4, -3.1], 12.6, 2.3, 0.04);
}

/** The small white drum by the entrance. */
function drum(b: ModelBuilder) {
  curved(
    b,
    [
      [6.4, -8.5],
      [6.72, -9.7],
      [6.52, -10.92],
      [5.7, -11.82],
      [4.9, -12.32],
    ],
    [0.9, 5.88],
    { tint: PALE, groove: PALE_GROOVE }
  );
}

/** The deck to the doors, under a pergola. */
function entrance(b: ModelBuilder) {
  const wall = new Elevation(b, [22.5, 3.3], [1.9, -5.9]);
  const [near, far]: Span = [2.95, 12.75];
  const out = 4.3;
  b.use(DECK);
  wall.block([0.6, 14.45], [-2, 0.97], out + 0.25);
  b.use(0x808080);

  for (let u = 1.2; u < 14; u += 0.6)
    wall.face(
      [
        [u, 0.985, 0.1],
        [u + 0.05, 0.985, 0.1],
        [u + 0.05, 0.985, out - 0.1],
        [u, 0.985, out - 0.1],
      ],
      [0, 1, 0]
    );

  // The boarded balustrade along its far edge.
  b.use(DECK);
  wall.block([2.2, 11.2], [0.97, 1.95], out + 0.22, out + 0.08);
  b.use(0x7a7a7a);
  wall.block([2.15, 11.25], [1.95, 2.02], out + 0.3, out);

  for (let y = 1.12; y < 1.9; y += 0.16)
    for (const v of [out + 0.07, out + 0.23])
      wall.face(
        [
          [2.2, y, v],
          [11.2, y, v],
          [11.2, y + 0.03, v],
          [2.2, y + 0.03, v],
        ],
        [0, 0, v > out + 0.1 ? 1 : -1]
      );

  // Steps from its end down to the garden.
  b.use(DECK);

  for (let i = 0; i < 6; i++)
    wall.block([11.4, 14.4], [-2, 0.8 - i * 0.17], out + 0.6 + i * 0.33, out);

  // The pergola: a beam on posts, and one across from each to the wall.
  b.use(STEEL);
  wall.block([near - 0.1, far + 0.1], [4.12, 4.44], out + 0.06, out - 0.06);
  const posts = [0, 1, 2, 3, 4].map((i) => near + ((far - near) * i) / 4);

  for (const u of posts)
    wall.block(around(u, 0.05), [4.16, 4.4], out - 0.06, 0.1);
  b.use(POST);

  for (const u of posts)
    wall.block(
      around(u, 0.07),
      [0.97, 4.12],
      out + 0.07,
      out - 0.07,
      "upright"
    );

  // The doors, in a glass wall under a canopy.
  const doors = new Elevation(b, [9.33, -2.6], [11.33, -7]);
  const wide = doors.length;
  b.use(GLASS, FOYER);
  doors.skin([0, wide], [0.97, 4.1], 0.04, []);
  b.use(BATTEN);

  for (const u of [0.08, 1.2, 2.4, 3.6, wide - 0.08])
    doors.block(around(u, 0.07), [0.97, 4.1], 0.13, 0.04, "upright");
  doors.block([0, wide], [3.12, 3.26], 0.13, 0.04);

  for (const u of [0.72, 1.8, 3, 4.15])
    doors.block(around(u, 0.05), [0.97, 3.12], 0.11, 0.04, "upright");
  b.use(POST);

  for (const u of [1, 1.4, 2.2, 2.6])
    doors.block(around(u, 0.02), [1.6, 2.6], 0.22, 0.16);
  b.use(0x9a9a9a);
  doors.block([-0.1, wide + 0.35], [4.1, 4.34], 1.6, 0);
  b.use(0x808080, 0xffffff);

  for (const u of [1.2, 3.6])
    doors.block(around(u, 0.09), [4.07, 4.11], 0.95, 0.77);
}

export const stJosephs: Civic = {
  id: "stJosephs",
  name: "Saint Joseph’s Catholic Church",
  osm: 290627877,
  site: [1749244.7, 5426328.2, 13.1],
  gone: [
    {
      outline: [
        [10.8, -1.9],
        [19.8, 2],
        [21.5, -2.1],
        [12.6, -6],
      ],
      high: 4.5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();

    church(b);
    chapel(b);
    drum(b);
    entrance(b);

    return { solid: b.build() };
  },
};
