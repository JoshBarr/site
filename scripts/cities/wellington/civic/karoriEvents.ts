import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { block, face, on, panesOn, share, upright, wallFrom } from "./faces";
import { along, type Place, unit } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Karori Event Centre: a tall glass corner under a thin white roof that flares
// up past it, with seven big white blades wrapped round against the sun, and a
// row of folding doors along the front.
//
// The outline and heights are the council's 2022 model's. The blades, the bays
// and the doors are measured off the council's photo of that side, and all of
// it matched to a photo of 2018, when the building was finished but not yet
// fitted out, on the community's fundraising page. The end by the car park, its
// two wide bays and the doors past them, is off a photo Scoop had of it lit up
// one night in April 2020. How far along those doors are is by eye.
//
// The council's model has its walls out at the roof's edge, where the glass
// should be over a metre further in. So the roof and the blades stand out past
// that by less than they really do, to keep the building's size about right.
// How deep the blades are is a guess, and so is where the side door's canopy is.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

/** Where that is, NZTM and above the sea. */
const CENTRE = [1745587.5, 5428134.4, 161] as const;

/** The tall part's corners, clockwise from behind its east end. */
const BEHIND: Place = [9.18, -9.91];
const EAST: Place = [7.42, -15.37];
const CORNER: Place = [-13.74, -8.82];
const VALLEY: Place = [-12.03, -3.5];
const WEST: Place = [-11, 0.28];

const FRONT = wallFrom(EAST, CORNER);
const SIDE = wallFrom(CORNER, VALLEY);
const SIDE_ON = wallFrom(VALLEY, WEST);
const PLANT = wallFrom([-10.6, 0.15], [-9.41, 3.98]);

/** Where the posts and the glass's bays are along the front. */
const BAYS = [1.8, 4.8, 7.8, 10.8, 13.8, 16.8, 21.75];
const DOORS = [7.8, 10.8, 13.8, 16.8] as const;
const DOOR_TOP = 3.05;
const SOFFIT = 7.86;

// Greys.
const WHITE = 0xe8e8e8;
const UNDER = 0xc2c2c2;
const FRAME = 0x6e6e6e;
const STEEL = 0xa4a4a4;
const TIN = 0x8a8a8a;
const CONCRETE = 0x9c9c9c;

/** The way out from a corner, as long as it takes to be 1 m from both walls. */
function mitre(before: Place, at: Place, after: Place): Place {
  const [p, q] = [wallFrom(before, at).out, wallFrom(at, after).out];
  const both: Place = [p[0] + q[0], p[1] + q[1]];
  const long = 2 / Math.hypot(...both);

  return along([0, 0], unit(both), long);
}

/** The roof's edge: thin, and rising as it goes out. */
function roof(b: ModelBuilder) {
  const edge = [
    { at: BEHIND, out: wallFrom(BEHIND, EAST).out, y: 7.8 },
    { at: EAST, out: mitre(BEHIND, EAST, CORNER), y: 8.1 },
    { at: CORNER, out: mitre(EAST, CORNER, VALLEY), y: 8.12 },
    { at: VALLEY, out: mitre(CORNER, VALLEY, WEST), y: 7.81 },
    { at: WEST, out: SIDE_ON.out, y: 8.02 },
  ];

  const to = (i: number, off: number, up: number): Vec =>
    upright(along(edge[i].at, edge[i].out, off), edge[i].y + up);

  for (let i = 1; i < edge.length; i++) {
    const middle: Vec = [-2, 7.9, -7];

    const strip = (from: [number, number], past: [number, number]) =>
      b.quad(
        middle,
        to(i - 1, ...from),
        to(i, ...from),
        to(i, ...past),
        to(i - 1, ...past)
      );

    b.use(WHITE);
    strip([-0.1, 0.02], [0.8, 0.3]);
    strip([0.8, 0.3], [0.8, 0.13]);
    b.use(UNDER, 0x1c1c1c);
    strip([0.8, 0.13], [0.02, -0.24]);
  }
}

/** Seven blades round the corner, each tipped down at its outer edge. */
function blades(b: ModelBuilder) {
  const turn = mitre(EAST, CORNER, VALLEY);
  const bend = mitre(CORNER, VALLEY, WEST);

  const path = [
    { at: on(FRONT, 1, 0), out: FRONT.out },
    { at: CORNER, out: turn },
    { at: VALLEY, out: bend },
    { at: on(SIDE_ON, SIDE_ON.length - 0.3, 0), out: SIDE_ON.out },
  ];

  b.use(WHITE);

  for (let i = 0; i < 7; i++) {
    const y = 4.2 + i * 0.4;

    b.loft(
      path.map(({ at, out }): Vec[] => [
        upright(along(at, out, 0.2), y + 0.13),
        upright(along(at, out, 0.4), y + 0.08),
        upright(along(at, out, 0.56), y - 0.1),
        upright(along(at, out, 0.36), y - 0.06),
      ])
    );
  }

  // The posts they hang from, which go on up to hold the roof.
  b.use(STEEL);

  const posts = [
    ...BAYS.map((t) => on(FRONT, t, 0.24)),
    on(SIDE, 0.6, 0.24),
    on(SIDE, 5.3, 0.24),
    on(SIDE_ON, 3.5, 0.24),
  ];

  for (const [x, z] of posts) b.cylinder([x, 4.05, z], [x, 8, z], 0.055);
}

function front(b: ModelBuilder, glass: PaneBuilder) {
  panesOn(b, glass, FRONT, BAYS, [0.05, 1.68], { glow: 0x808080 });
  panesOn(b, glass, FRONT, BAYS, [4.62, 7.28], { glow: 0x808080, bay: 20 });
  // What was read off the photo stops short of the corner and of the doors.
  const corner = [20.8, BAYS[6]];
  panesOn(b, glass, FRONT, corner, [1.66, 4.64], { glow: 0x808080, bay: 40 });
  panesOn(b, glass, FRONT, [16.8, 20.8], [1.66, 2.2], { glow: 0x808080 });
  // Under the canopy the council's model is open.
  const entry = BAYS.slice(0, 3);
  panesOn(b, glass, FRONT, entry, [1.66, 4.64], { glow: 0x808080, bay: 50 });
  b.use(FRAME);

  for (const t of BAYS)
    block(b, FRONT, [t - 0.08, t + 0.08], [0, SOFFIT], [0.03, 0.14]);

  for (const y of [0.05, DOOR_TOP, 4.6, 7.24])
    face(b, FRONT, [BAYS[0], 22.1], [y, y + 0.1], 0.1);
  // Each bay of doors has four leaves with broad frames.

  for (let i = 1; i < DOORS.length; i++)
    for (const t of share(DOORS[i - 1], DOORS[i], 4).slice(1, 4))
      face(b, FRONT, [t - 0.09, t + 0.09], [0.1, DOOR_TOP], 0.11);
  face(b, FRONT, [DOORS[0], DOORS[3]], [0.1, 0.28], 0.115);
  face(b, FRONT, [DOORS[3], 22], [1.5, 1.58], 0.1);

  // The solid corner post.
  block(b, FRONT, [21.9, FRONT.length + 0.13], [-0.4, SOFFIT], [0.02, 0.13]);
  block(b, SIDE, [-0.13, 0.26], [-0.4, SOFFIT], [0.02, 0.13]);
}

function side(b: ModelBuilder, glass: PaneBuilder) {
  for (const [wall, edges, bay] of [
    [SIDE, [0.26, SIDE.length], 40],
    [SIDE_ON, [0, SIDE_ON.length], 50],
  ] as const) {
    const ends = [edges[0], edges[edges.length - 1]] as const;
    const lit = { glow: 0x808080, bay, off: 0.08 };
    panesOn(b, glass, wall, edges, [0, 1.48], lit);
    panesOn(b, glass, wall, edges, [4.62, 7.06], lit);
    b.use(FRAME);

    for (const y of [0, 1.48, DOOR_TOP, 4.6])
      face(b, wall, ends, [y, y + 0.09], 0.14);
  }

  panesOn(b, glass, SIDE, [0.26, 0.8], [1.48, 4.62], { glow: 0x808080 });
  b.use(FRAME);
  block(b, SIDE, [5.22, 5.4], [-0.3, 7.6], [0.03, 0.18]);
  block(b, SIDE_ON, [3.7, SIDE_ON.length], [-0.3, 7.7], [0.03, 0.18]);

  // Concrete past the glass, with a pair of doors in it under a tin canopy.
  b.use(CONCRETE);

  for (const [across, up] of [
    [
      [0, 1.15],
      [-0.4, 3.2],
    ],
    [
      [3.15, 3.95],
      [-0.4, 3.2],
    ],
    [
      [1.15, 3.15],
      [2.72, 3.2],
    ],
  ] as const)
    face(b, PLANT, across, up, 0.04);

  const leaves = [1.15, 2.15, 3.15];
  panesOn(b, glass, PLANT, leaves, [0, 2.72], { glow: 0x808080, bay: 60 });
  b.use(FRAME);

  for (const [t, wide] of [
    [1.22, 0.07],
    [2.15, 0.13],
    [3.08, 0.07],
  ])
    block(b, PLANT, [t - wide, t + wide], [0, 2.72], [0.02, 0.13]);

  for (const y of [0, 2.62]) face(b, PLANT, [1.15, 3.15], [y, y + 0.12], 0.125);

  b.use(TIN);
  block(b, PLANT, [0.6, 3.4], [3.2, 3.3], [0.02, 1.3]);
}

/** The posts of the entrance's canopy, on their concrete feet. */
function entrance(b: ModelBuilder) {
  for (const [x, z] of [
    [-0.05, -14.5],
    [5.55, -16.2],
  ]) {
    b.use(STEEL);
    b.cylinder([x, 0.3, z], [x, 3.66, z], 0.07);
    b.use(CONCRETE);
    b.cylinder([x, -0.4, z], [x, 1.35, z], 0.17);
  }
}

export const karoriEvents: Civic = {
  id: "karori-events",
  name: "Karori Event Centre",
  osm: 641757146,
  site: CENTRE,
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();
    roof(solid);
    blades(solid);
    front(solid, glass);
    side(solid, glass);
    entrance(solid);

    return { solid: solid.build(), glass: glass.build() };
  },
};
