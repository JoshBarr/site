import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { column, fin, hung, lamps, lobby, room } from "./aitkenParts";
import { block, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Freyberg Building behind Aitken Street, put up for government offices
// in 1979: fourteen floors of dark glass, set well back in a cage of pale
// concrete slabs and thin uprights, over a dark foot that's narrower than it.
//
// Its plan and height, its sloped plant room and its terrace are off the
// council's survey and the 2025 aerial photo. The cage is off an estate
// agent's photo (about 2017) and Tom Ackroyd's (2025), and the entrance on the
// south side off the first of those. The terrace's wall by the Archives is off
// a street photo of 2025.
//
// Guessed: the canopy up on the north side, which is only known from the air,
// what's round the entrance now, and the rooms.

const NW: Place = [-18, -18.7];
const NE: Place = [19.7, -16.6];
const SE: Place = [18.2, 11.8];
const SW: Place = [-19.4, 9.8];
const CAGE: readonly Place[] = [NW, NE, SE, SW];

/** Corners moved in by `d`, on the building's own axes. */
const within = (d: number): Place[] =>
  (
    [
      [NW, 1, 1],
      [NE, -1, 1],
      [SE, -1, -1],
      [SW, 1, -1],
    ] satisfies [Place, number, number][]
  ).map(([[x, z], e, s]): Place => [
    x + (e - s * 0.055) * d,
    z + (s + e * 0.055) * d,
  ]);

const GLASS = within(1.05);
const FOOT = within(1.7);

/** Between a cage's corners, as each side is seen from outside. */
const SIDES = [
  { from: 1, to: 0, bays: 19, piers: 9, seed: 3 },
  { from: 2, to: 1, bays: 14, piers: 7, seed: 5 },
  { from: 3, to: 2, bays: 19, piers: 9, seed: 7 },
  { from: 0, to: 3, bays: 14, piers: 7, seed: 9 },
];

const FIRST = 6.1;
const STOREYS = 14;
const EAVES = 53.7;
const RISE = (EAVES - FIRST) / STOREYS;
const TOP = 55;
const TERRACE = -0.5;

const CONCRETE = 0xb8b8b8;
const UNDER = 0x8c8c8c;
const PIER = 0x565656;
const DARK = 0x464646;
const WALL = 0x8e8e8e;
const PALE = 0xb4b4b4;
const ROOF = 0xa4a4a4;
const PLANT = 0x8a8a8a;
const DECK = 0x787878;
const PLANTED = 0x5a5a5a;
const RAIL = 0x9a9a9a;

/** What's flat between two outlines of four corners. */
function ledge(
  b: ModelBuilder,
  outer: readonly Place[],
  inner: readonly Place[],
  y: number,
  faces: "up" | "down"
) {
  outer.forEach((p, i) => {
    const j = (i + 1) % 4;
    sheet(b, [p, outer[j], inner[j], inner[i]], y, faces);
  });
}

function cage(b: ModelBuilder, glass: PaneBuilder) {
  for (let k = 0; k <= STOREYS; k++) {
    const y = FIRST + RISE * k;

    const [low, high]: Span =
      k === 0
        ? [y - 0.65, y + 0.1]
        : k === STOREYS
          ? [y, TOP]
          : [y - 0.22, y + 0.1];

    const out = k === STOREYS ? within(-0.45) : CAGE;

    b.use(CONCRETE);
    sides(b, out, [low, high]);

    if (k < STOREYS) ledge(b, out, GLASS, high, "up");
    b.use(UNDER);
    ledge(b, out, k ? GLASS : FOOT, low, "down");
  }

  for (const { from, to, bays, seed } of SIDES) {
    const edge = new Elevation(b, CAGE[from], CAGE[to]);
    const behind = new Elevation(b, GLASS[from], GLASS[to]);

    hung(behind, glass, [0, behind.length], [FIRST, EAVES], STOREYS, {
      v: 0.05,
      panes: bays * 2,
      room: 4,
      wall: 0.24,
      lit: 0.36,
      behind: 0x3a,
      seed,
    });

    // None stands at a corner: the slabs meet there with nothing to hold them.
    b.use(CONCRETE);
    const step = (edge.length - 1.9) / bays;

    for (let i = 0; i <= bays; i++)
      fin(edge, 0.95 + i * step, [FIRST - 0.1, EAVES], {
        wide: 0.2,
        v: 0.05,
        back: -0.3,
      });
  }
}

/** Big panes between dark piers, all round, on a terrace over the plaza. */
function foot(b: ModelBuilder, glass: PaneBuilder) {
  const top = FIRST - 0.65;

  for (const { from, to, piers } of SIDES) {
    const wall = new Elevation(b, FOOT[from], FOOT[to]);
    lobby(wall, glass, [0, wall.length], [TERRACE + 0.3, top], {
      pane: wall.length / piers / 2,
      rise: 3.6,
      v: 0.05,
    });
    b.use(PIER);

    for (let i = 0; i <= piers; i++) {
      const u = (wall.length * i) / piers;
      wall.block([u - 0.4, u + 0.4], [TERRACE, top], 0.5, 0, "upright");
    }

    patch(wall, [0, wall.length], [TERRACE - 0.2, TERRACE + 0.3], 0.12);
    bar(wall, [0, wall.length], [top - 0.35, top], 0.2);
  }

  const core: readonly Place[] = [
    [-8, -9.8],
    [9.4, -8.8],
    [8.8, 2.6],
    [-8.6, 1.6],
  ];

  room(b, FOOT, core, [TERRACE + 0.1, top - 0.1], 0.8);
  lamps(b, [-12.8, -14.6], [15.6, -13], top - 0.13, 3.8, 0.3);
  lamps(b, [-13.6, 5.6], [14.4, 7.2], top - 0.13, 3.8, 0.3);
}

function terrace(b: ModelBuilder) {
  const [nw, ne, se, sw] = [
    [-18, -18.7],
    [23.3, -16.4],
    [21.6, 15.7],
    [-18.6, 9.7],
  ] satisfies Place[];

  const step: Place = [6.4, 15];
  const back: Place = [6.6, 10.6];

  b.use(DECK);
  sheet(b, [nw, ne, se, step, back, sw], TERRACE, "up");
  b.use(WALL);

  for (const [p, q] of [
    [se, ne],
    [sw, back],
    [step, se],
    [nw, sw],
  ]) {
    const wall = new Elevation(b, p, q);
    bar(wall, [0, wall.length], [-11.2, 0.4], 0, -0.25);
  }

  // Planting along the south and the east of it.
  b.use(PLANTED);
  sheet(
    b,
    [
      [21.3, -8],
      [22.6, -8],
      [21.4, 15.4],
      [6.6, 14.8],
      [6.7, 12.6],
      [20.2, 13.2],
    ],
    0.2,
    "up"
  );

  // A rail along the lane, where the ground drops.
  const lane = new Elevation(b, nw, sw);
  b.use(RAIL);

  for (const y of [0.85, 1.35]) lane.block([12, 28], [y, y + 0.06], 0, -0.06);

  for (let u = 12; u <= 28; u += 2)
    fin(lane, u, [0.4, 1.4], { wide: 0.06, v: 0, back: -0.06 });
}

/** The way in from Aitken Street, below the terrace: a deep canopy with the name. */
function entrance(b: ModelBuilder) {
  const outline: readonly Place[] = [
    [-17, 9.8],
    [-5.6, 10.4],
    [-5.9, 15.6],
    [-17.3, 15],
  ];

  const wall = new Elevation(b, [-18.6, 9.72], [-5.6, 10.4]);
  const lip = new Elevation(b, outline[3], outline[2]);

  b.use(DARK);
  sides(b, outline, [0.25, 0.95]);
  sheet(b, outline, 0.95, "up");
  b.use(0x8c8c8c, 0x141414);
  sheet(b, outline, 0.25, "down");
  b.use(0xc8c8c8, 0x303030);
  lip.letters("FREYBERG BUILDING", [lip.length / 2, 0.42, 0.02], 0.36, {
    flat: true,
    depth: 0.02,
  });
  lamps(b, [-15.4, 12.4], [-7, 12.9], 0.25, 2.2);

  // Metal panels, and glass doors with the light on inside.
  b.use(0x9a9a9a);
  patch(wall, [0.4, 8.4], [-3.6, 0.25], 0.04);
  b.use(0x6c6c6c);

  for (const u of [3, 5.7])
    patch(wall, [u - 0.02, u + 0.02], [-3.6, 0.25], 0.05);
  b.use(0x3a3a3a, 0x545454);
  patch(wall, [8.6, 12.8], [-3.6, 0.1], 0.04);
  b.use(0x6e6e6e);

  for (const u of [8.6, 10, 11.4, 12.8])
    patch(wall, [u - 0.05, u + 0.05], [-3.6, 0.1], 0.06);

  b.use(0x7c7c7c);
  column(b, [-15.2, 14], [-3.8, 0.25], 0.26, 8);

  // The pale box beside it, boarded in wide metal strips.
  const box: readonly Place[] = [
    [-5.6, 10.4],
    [6.6, 11],
    [6.3, 16.8],
    [-5.9, 16.2],
  ];

  b.use(PALE);
  sides(b, box, [-6, 2.1]);
  b.use(0x747474);
  sheet(b, box, 1.8, "up");
  b.use(PALE);
  box.forEach((p, i) => board(b, p, box[(i + 1) % 4], [1.7, 2.15], 0.3));
  b.use(0x8a8a8a);

  for (const [p, q] of [
    [box[3], box[2]],
    [box[2], box[1]],
  ]) {
    const side = new Elevation(b, p, q);

    for (const y of [-2.4, -1.5, -0.6, 0.3, 1.2])
      patch(side, [0, side.length], [y - 0.02, y + 0.02], 0.02);
  }
}

/** Over the way in up on the north side: a grid of glass, and a pale edge. */
function canopy(b: ModelBuilder) {
  const y = 4.6;
  b.use(0x7a7a7a);
  const grid = new Elevation(b, [19.2, -20], [-3.2, -21.2]);

  for (let i = 0; i <= 14; i++)
    grid.block(
      [(i * grid.length) / 14 - 0.05, (i * grid.length) / 14 + 0.05],
      [y - 0.14, y],
      0,
      -2.9
    );

  for (const v of [-0.9, -1.8, -2.8])
    grid.block([0, grid.length], [y - 0.1, y - 0.02], v, v - 0.08);

  const edge: readonly Place[] = [
    [19.2, -19.9],
    [-3.2, -21.1],
    [-3.1, -22.8],
    [19.3, -21.6],
  ];

  b.use(PALE);
  sides(b, edge, [y - 0.4, y + 0.1]);
  sheet(b, edge, y + 0.1, "up");
  b.use(0x808080);
  sheet(b, edge, y - 0.4, "down");
  b.use(PIER);

  for (const t of [0.04, 0.35, 0.66, 0.96])
    column(b, [19.2 - 22.4 * t, -20.7 - 1.2 * t], [1.6, y - 0.4], 0.14, 6);
}

function roof(b: ModelBuilder) {
  const out = within(-0.45);

  const base: readonly Place[] = [
    [-9.9, -11.9],
    [13.1, -10.7],
    [12.2, 5.1],
    [-10.7, 3.9],
  ];

  const rim: readonly Place[] = [
    [-8, -9.7],
    [11, -8.7],
    [10.3, 2.9],
    [-8.6, 1.8],
  ];

  const at = ([x, z]: Place, y: number): Vec => [x, y, z];

  base.forEach((p, i) => {
    const j = (i + 1) % 4;
    b.use(ROOF);
    b.quad(
      [1, 0, -3],
      at(out[i], TOP),
      at(out[j], TOP),
      at(base[j], 55.6),
      at(p, 55.6)
    );
    b.use(PLANT);
    b.quad(
      [1, 50, -3],
      at(p, 56.9),
      at(base[j], 56.9),
      at(rim[j], 62.6),
      at(rim[i], 62.6)
    );
  });
  b.use(0x6c6c6c);
  sides(b, base, [55.6, 56.9]);
  b.use(PALE);
  sides(b, rim, [61.6, 62.6], true);
  sheet(b, rim, 61.6, "up");

  const crate = (
    [x, z]: Place,
    [wide, deep]: Place,
    high: number,
    low = 61.6
  ) =>
    block(
      b,
      [
        [x - wide / 2, z - deep / 2],
        [x + wide / 2, z - deep / 2],
        [x + wide / 2, z + deep / 2],
        [x - wide / 2, z + deep / 2],
      ],
      [low, high]
    );

  b.use(PALE);
  crate([1.1, -3.3], [5.9, 2.4], 63.2);

  for (const z of [-4.2, -2.6, -1.2]) crate([7.4, z], [1.1, 1.2], 62.8);
  crate([1.2, -7.9], [2, 1], 62.6);
  b.use(DARK);

  for (let i = 0; i < 10; i++)
    sheet(
      b,
      Array.from({ length: 6 }, (_, k): Place => [
        -1.3 + (i % 5) * 1.2 + Math.cos((k * Math.PI) / 3) * 0.42,
        -3.85 + Math.floor(i / 5) * 1.1 + Math.sin((k * Math.PI) / 3) * 0.42,
      ]),
      63.22,
      "up"
    );
  crate([-3.1, -1], [0.8, 2], 65.3);
}

export const freybergBuilding: Civic = {
  id: "freyberg-building",
  name: "Freyberg Building",
  osm: 908234809,
  site: [1749008.8, 5429034.3, 14.2],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    cage(b, glass);
    foot(b, glass);
    terrace(b);
    entrance(b);
    canopy(b);
    roof(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
