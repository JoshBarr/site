import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Gifford Observatory in the bush on Mount Victoria: a plain rendered box
// with a flat roof, a white dome at one end and the steps up to its door at the
// other. It's Wellington College's, from the 1920s.
//
// All of it is modelled, on the walls of the council's block. The dome's size
// and shutter, the state of the roof and what's on the walls are off the
// council's aerial photos of 2022 and 2025; the door, the steps and the dome's
// edge off two photos of 2006 on Wikimedia Commons.
//
// In 2006 the walls had a night sky and portraits painted on them. In 2022 they
// were plain grey, so they're plain here. Guessed: the south side, which bush
// hides, and that the dome's shut.

const WALL = 0x929292;
const STAIN = 0x848484;
const FASCIA = 0xc4c4c4;
const ROOF = 0x545454;
const PEELED = 0x8e8e8e;
const DOME = 0xc8c8c8;
const SEAM = 0xacacac;
const DARK = 0x3e3e3e;
const TIMBER = 0x868686;

const TOP = 2.45;
const DEEP = -3.4;

const NORTH_WEST: Place = [-4.6, -3.2];
const NORTH_EAST: Place = [3.4, -1.5];
const SOUTH_EAST: Place = [2.4, 3.1];
const SOUTH: Place = [-2.2, 2.1];
const STEP: Place = [-2.1, 1.4];
const SOUTH_WEST: Place = [-5.4, 0.7];

/** Its corners, so that each wall's left end from outside comes first. */
const PLAN = [NORTH_EAST, NORTH_WEST, SOUTH_WEST, STEP, SOUTH, SOUTH_EAST];

function box(b: ModelBuilder) {
  const sides = PLAN.map(
    (from, i) => new Elevation(b, from, PLAN[(i + 1) % PLAN.length])
  );

  const [north, west] = sides;
  const door: Opening = { u: [0.42, 1.22], y: [0, 2.02] };

  for (const e of sides) {
    b.use(WALL);

    if (e === west) e.skin([0, e.length], [DEEP, TOP], 0, [door], -0.16);
    else strip(e, [0, e.length], [DEEP, TOP], 0);
    b.use(FASCIA);
    e.block([-0.06, e.length + 0.06], [TOP - 0.08, TOP + 0.1], 0.1, -0.12);
  }

  // The roof, its paint gone in patches.
  const flat = (points: Place[], y: number) =>
    b.polygon(
      [points[0][0], -20, points[0][1]],
      points.map(([x, z]): Vec => [x, y, z])
    );

  b.use(ROOF);
  flat([NORTH_WEST, NORTH_EAST, SOUTH_EAST, STEP, SOUTH_WEST], TOP + 0.02);
  flat([STEP, SOUTH, SOUTH_EAST], TOP + 0.02);

  for (let i = 0; i < 22; i++) {
    const u = 0.4 + roll(i * 11 + 3) * 3.4;
    const v = -0.35 - roll(i * 17 + 5) * 3;
    const wide = 0.1 + roll(i * 23 + 7) * 0.3;
    const deep = 0.08 + roll(i * 29 + 1) * 0.2;
    b.use(i % 3 ? PEELED : 0x707070);
    flat(
      [
        [u - wide, v],
        [u - wide * 0.2, v - deep],
        [u + wide, v - deep * 0.3],
        [u + wide * 0.5, v + deep],
        [u - wide * 0.6, v + deep * 0.7],
      ].map(([along, out]) => north.place(north.length - along, out)),
      TOP + 0.03 + i * 0.0008
    );
  }

  // A slot of a window high up on the north side, a shelf under it and a lamp.
  b.use(DARK);
  strip(north, [2, 3.05], [2.22, 2.35], 0.012);
  b.use(FASCIA);
  north.block([2, 3.05], [1.48, 1.66], 0.05);
  b.use(0x808080, 0xffffff);
  north.block([7.16, 7.32], [2.06, 2.2], 0.14);
  b.use(STAIN);
  north.block([7.2, 7.25], [1, 2.06], 0.04, 0, "upright");
  strip(north, [4.8, 4.84], [-1.2, 2.36], 0.008);

  // The door, in its deep frame.
  b.use(0x6a6a6a);
  strip(west, door.u, door.y, -0.15);
  b.use(FASCIA);
  strip(west, [door.u[0], door.u[0] + 0.07], door.y, -0.13);
  strip(west, [door.u[1] - 0.07, door.u[1]], door.y, -0.13);
  strip(west, door.u, [door.y[1] - 0.07, door.y[1]], -0.13);
  b.use(DARK);
  strip(west, [1.05, 1.09], [0.95, 1.05], -0.12);
  b.use(STAIN);
  west.block([door.u[0] - 0.08, door.u[1] + 0.08], [2.04, 2.16], 0.07);

  steps(west, [door.u[0] - 0.06, door.u[1] + 0.06]);
}

/** Timber steps up to the door, with a rail on both sides. */
function steps(e: Elevation, [l, r]: Span) {
  const { b } = e;
  const [run, drop] = [2.3, 1.45];
  const treads = 8;

  b.use(TIMBER);

  for (let i = 0; i < treads; i++) {
    const v = 0.02 + (run * i) / treads;
    const y = -0.02 - (drop * i) / treads;
    e.block([l, r], [y - 0.045, y], v + run / treads + 0.02, v);
  }

  for (const u of [l, r]) {
    const [near, far] = [u - 0.03, u + 0.03];

    // The board that holds the treads, and the rail over it.
    for (const [foot, tall] of [
      [-0.26, 0.24],
      [0.9, 0.05],
    ])
      b.loft(
        [
          [0.02, foot],
          [run + 0.05, foot - drop],
        ].map(([v, y]): Vec[] => [
          e.at([near, y, v]),
          e.at([far, y, v]),
          e.at([far, y + tall, v]),
          e.at([near, y + tall, v]),
        ])
      );

    for (const [v, y] of [
      [0.08, 0.98],
      [run, 0.98 - drop],
    ])
      b.loft(
        [DEEP, y].map((level): Vec[] => [
          e.at([u - 0.05, level, v - 0.05]),
          e.at([u + 0.05, level, v - 0.05]),
          e.at([u + 0.05, level, v + 0.05]),
          e.at([u - 0.05, level, v + 0.05]),
        ])
      );
  }
}

const CENTRE: Place = [0.6, 0.55];
const RADIUS = 2.25;
const SPRING = 3.32;

function dome(b: ModelBuilder) {
  const round = (radius: number, y: number) =>
    Array.from({ length: 28 }, (_, i): Vec => {
      const angle = (i / 14) * Math.PI;

      return [
        CENTRE[0] + Math.cos(angle) * radius,
        y,
        CENTRE[1] + Math.sin(angle) * radius,
      ];
    });

  // It turns on a low wall, over a dark gap.
  b.use(FASCIA);
  b.loft([round(RADIUS - 0.08, TOP), round(RADIUS - 0.08, 2.84)], {
    caps: false,
  });
  b.use(DARK);
  b.loft([round(RADIUS - 0.12, 2.84), round(RADIUS - 0.12, 2.92)], {
    caps: false,
  });
  b.use(DOME);
  b.loft(
    [
      round(RADIUS - 0.12, 2.9),
      round(RADIUS + 0.03, 2.92),
      round(RADIUS + 0.03, 3),
      round(RADIUS, 3.02),
      ...[0, 14, 28, 42, 56, 69, 81].map((degrees) => {
        const angle = (degrees * Math.PI) / 180;

        return round(
          RADIUS * Math.cos(angle),
          SPRING + RADIUS * Math.sin(angle)
        );
      }),
    ],
    { caps: true }
  );

  // The shutter: a raised strip over the top, a little to the west of it, from
  // the lower flap on the north side to low on the south.
  const north: Place = [0.074, -0.997];
  const east: Place = [0.997, 0.074];

  const at = (along: number, over: number, y: number): Vec => [
    CENTRE[0] + north[0] * along + east[0] * over,
    y,
    CENTRE[1] + north[1] * along + east[1] * over,
  ];

  const strips = (
    [l, r]: Span,
    [inner, outer]: Span,
    [from, to]: Span,
    n: number
  ) =>
    b.loft(
      Array.from({ length: n + 1 }, (_, i): Vec[] => {
        const angle = ((from + ((to - from) * i) / n) * Math.PI) / 180;

        const place = (radius: number, over: number) =>
          at(Math.cos(angle) * radius, over, SPRING + Math.sin(angle) * radius);

        return [
          place(outer, l),
          place(outer, r),
          place(inner, r),
          place(inner, l),
        ];
      })
    );

  const [l, r] = [-0.78, 0.42];
  b.use(DOME);
  strips([l, r], [RADIUS - 0.3, RADIUS + 0.06], [4, 158], 16);
  b.use(SEAM);

  for (const over of [l, r])
    strips(
      [over - 0.045, over + 0.045],
      [RADIUS - 0.3, RADIUS + 0.12],
      [2, 166],
      16
    );

  // The flap under it.
  b.use(DOME);
  b.loft(
    [
      [2.96, 0.3],
      [SPRING + 0.1, 0.24],
      [SPRING + 0.5, 0.06],
    ].map(([y, out]): Vec[] => {
      const reach = Math.sqrt(RADIUS ** 2 - Math.max(y - SPRING, 0) ** 2) + out;

      return [
        at(reach - 0.6, l, y),
        at(reach, l, y),
        at(reach, r, y),
        at(reach - 0.6, r, y),
      ];
    })
  );
}

function create() {
  const b = new ModelBuilder();

  box(b);
  dome(b);

  return { solid: b.build() };
}

export const giffordObservatory: Civic = {
  id: "gifford-observatory",
  name: "Gifford Observatory",
  osm: 611559448,
  site: [1749275, 5425845.2, 69.7],
  instead: "building",
  create,
};
