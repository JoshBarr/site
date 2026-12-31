import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  CREAM,
  DARK,
  front,
  GREY,
  lamp,
  lightsAt,
  roof,
  WHITE,
} from "./eastParts";
import type { Elevation, Span } from "./elevation";
import { patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Studio 57 at Wellington East Girls' College, by the drive between the South
// Wing and the pool: one big room under a low gable, with a lower part round
// its corner to the drive and a lean-to under its high windows.
//
// From the council's oblique photos of 2022, the 2025 aerial photo and the
// builder's photos from the air: the windows and louvres to the drive, the
// strip of glass down the south side, the plain gable to the bank, the
// parapet, and the vents along its ridge. Heights are from the lidar.
//
// Guessed: its doors.

const { at, side, block, deck, outline } = axes(67.7);

const FOOT = -1;
const RIDGE = 7.85;
const [WEST, EAST] = [-8, 14.4];
const [NORTH, MIDDLE, SOUTH] = [-5.6, 1, 7.5];
const EAVE = 5.75;
/** The parapet round the low part, and the flat roof inside it. */

const LOW = 4.3;
const PLINTH = 0x767676;

const corner = (points: readonly (readonly [number, number, number])[]) =>
  points.map(([u, v, y]): Vec => at(u, v, y));

function lowPart(b: ModelBuilder, glass: PaneBuilder) {
  const drive = side(b, [-11, -11.9], [-12.4, 8.2]);
  front(drive, glass, [0, drive.length], [FOOT, LOW], CREAM, [
    { u: [3.7, 5.3], y: [2.45, 3.95], across: 2, up: 2 },
    { u: [7.8, 11.7], y: [2.6, 4], across: 3, up: 4 },
    { u: [12.2, 16.2], y: [2.6, 4], across: 3, up: 4 },
    { u: [17.6, 18.5], y: [3.1, 3.9], across: 1, up: 1 },
  ]);
  b.use(PLINTH);
  patch(drive, [0, drive.length], [FOOT, 1.4], 0.012);
  b.use(DARK);

  for (const y of [2.5, 3.05, 3.6])
    patch(drive, [5.45, 5.95], [y, y + 0.3], 0.015);

  const wall = (from: Span, to: Span, windows: boolean) => {
    const face = side(b, from, to);
    front(
      face,
      glass,
      [0, face.length],
      [FOOT, LOW],
      CREAM,
      windows ? [{ u: [0.7, 4], y: [2.3, 3.55], across: 4, up: 2 }] : []
    );

    return face;
  };

  const north = wall([-7.3, -11.8], [-11, -11.9], false);
  wall([-7.3, -9.9], [-7.3, -11.8], false);
  const recess = wall([-1.2, -9.8], [-7.3, -9.9], true);
  b.use(WHITE);
  recess.block([0.6, 4.1], [1, 2.2], 0.04);
  b.use(GREY);
  north.block([1.1, 2.3], [FOOT, 2.2], 0.04);
  lamp(north, [1.7, 2.5]);

  const short = side(b, [6.7, -7.9], [-1.3, -8.8]);
  front(short, glass, [0, short.length], [FOOT, LOW], CREAM);
  wall([-12.4, 8.2], [WEST, 8.2], false);

  // Its parapet's pale cap, and the roof that falls in behind it.
  b.use(0x8e8e8e);
  b.polygon(
    at(-9, 0, -20),
    corner([
      [-11, -11.8, 4.02],
      [-12.3, 8.1, 4.02],
      [WEST, 8.1, 4.02],
      [WEST, -11.7, 4.02],
    ])
  );
  deck(b, [WEST, 6.7], [-9.8, NORTH], 4.02);

  for (const face of [drive, north, recess]) cap(face);

  // Three square roof lights where it runs back between the two buildings.
  for (const u of [1.9, 4.2, 6]) {
    b.use(WHITE);
    block(b, [u - 0.33, u + 0.33], [-7, -6.4], [4, 4.6]);
    b.use(0x3e3e3e);
    deck(b, [u - 0.22, u + 0.22], [-6.92, -6.48], 4.62);
  }
}

const cap = (wall: Elevation) => {
  wall.b.use(WHITE);
  wall.block([-0.08, wall.length + 0.08], [LOW - 0.12, LOW + 0.04], 0.08, -0.3);
};

/** The big room: two plain gables, and glass high up along the south. */
function room(b: ModelBuilder, glass: PaneBuilder) {
  for (const [u, from, to] of [
    [WEST, NORTH, SOUTH],
    [EAST, SOUTH, NORTH],
  ] as const) {
    const end = side(b, [u, from], [u, to]);
    const middle = Math.abs(MIDDLE - from);
    b.use(CREAM);
    sheet(
      end,
      [
        [0, u === WEST ? 3 : FOOT],
        [end.length, u === WEST ? 3 : FOOT],
        [end.length, EAVE],
        [middle, RIDGE - 0.1],
        [0, EAVE],
      ],
      0
    );
    b.use(u === WEST ? WHITE : 0x6a6a6a);
    end.band(
      [
        [-0.25, EAVE - 0.2],
        [middle, RIDGE - 0.2],
        [end.length + 0.25, EAVE - 0.2],
      ],
      0.2,
      0.16
    );

    if (u === WEST) continue;

    b.use(PLINTH);
    end.block([0, end.length], [FOOT, 1.1], 0.05);
    b.use(DARK);
    end.block([8, 8.75], [0.2, 1.6], 0.09);

    for (let i = 0; i < 7; i++)
      patch(end, [1 + i * 1.75, 1.22 + i * 1.75], [1.25, 1.4], 0.015);
  }

  const high = side(b, [WEST, SOUTH], [EAST, SOUTH]);
  front(
    high,
    glass,
    [0, high.length],
    [3.4, EAVE],
    WHITE,
    lightsAt([0.4, 3.2, 6.3, 9.4, 12.5, 15.6, 18.7], 2.6, [4.55, 5.4], {
      across: 3,
      up: 1,
      tone: 0xb0b0b0,
    })
  );

  const back = side(b, [EAST, NORTH], [WEST, NORTH]);
  front(back, glass, [0, back.length], [FOOT, EAVE], CREAM, [
    { u: [9.6, 12.2], y: [4.7, 5.35], across: 3, up: 1 },
    { u: [14.4, 17], y: [4.7, 5.35], across: 3, up: 1 },
  ]);

  // Below them, a lean-to against the way through to the pool.
  const [l, r, edge] = [-4.3, 11.7, 12.4];
  const lean = side(b, [l, edge], [r, edge]);
  front(lean, glass, [0, lean.length], [FOOT, 3.2], CREAM, [
    { u: [1, 2.6], y: [0.5, 2.6], across: 2, up: 1, tone: 0x5a5a5a },
    ...lightsAt([4.2, 7.6, 11], 2.4, [1.7, 2.7], { across: 3, up: 1 }),
  ]);

  for (const [u, from, to] of [
    [l, SOUTH, edge],
    [r, edge, SOUTH],
  ]) {
    const end = side(b, [u, from], [u, to]);
    b.use(CREAM);
    sheet(
      end,
      [
        [0, FOOT],
        [end.length, FOOT],
        [end.length, to === edge ? 3.2 : 3.7],
        [0, from === edge ? 3.2 : 3.7],
      ],
      0
    );
  }

  const door = side(b, [r, edge], [r, SOUTH]);
  b.use(0x5a5a5a);
  door.block([1.6, 2.7], [FOOT, 2.5], 0.04);
  lamp(door, [2.15, 2.75]);
}

function roofs(b: ModelBuilder) {
  const pale = { paint: 0x929292, seam: 0x9c9c9c, edge: 0xa8a8a8 };
  const [w, e] = [WEST - 0.25, EAST + 0.3];

  roof(
    b,
    corner([
      [e, NORTH - 0.4, EAVE - 0.1],
      [w, NORTH - 0.4, EAVE - 0.1],
      [w, MIDDLE, RIDGE],
      [e, MIDDLE, RIDGE],
    ]),
    pale
  );
  roof(
    b,
    corner([
      [w, SOUTH + 0.4, EAVE - 0.1],
      [e, SOUTH + 0.4, EAVE - 0.1],
      [e, MIDDLE, RIDGE],
      [w, MIDDLE, RIDGE],
    ]),
    pale
  );
  roof(
    b,
    corner([
      [-4.5, 12.6, 3.25],
      [12, 12.6, 3.25],
      [12, SOUTH, 3.85],
      [-4.5, SOUTH, 3.85],
    ]),
    { ...pale, paint: 0x9a9a9a }
  );
  b.use(0xa8a8a8);
  b.loft(
    [w, e].map((u) =>
      corner([
        [u, MIDDLE - 0.25, RIDGE - 0.04],
        [u, MIDDLE + 0.25, RIDGE - 0.04],
        [u, MIDDLE, RIDGE + 0.08],
      ])
    )
  );

  for (const u of [-3.8, 1.1, 5.8, 11]) {
    b.sides = 8;
    b.use(0xaeaeae);
    b.cylinder(at(u, 1.4, 7.6), at(u, 1.4, 8.2), 0.2);
    b.cylinder(at(u, 1.4, 8.2), at(u, 1.4, 8.6), 0.34);
  }

  for (const u of [-2.5, 3.4, 7.7]) {
    b.use(WHITE);
    block(b, [u - 0.36, u + 0.36], [7.85, 8.55], [3.6, 4]);
    b.use(0x3e3e3e);
    deck(b, [u - 0.24, u + 0.24], [7.97, 8.43], 4.02);
  }

  b.use(0x9a9a9a);
  const high = side(b, [WEST, SOUTH], [EAST, SOUTH]);
  high.block([-0.2, high.length + 0.2], [5.52, 5.66], 0.5, 0.36);
}

export const eastStudio57: Civic = {
  id: "east-studio-57",
  name: "Wellington East Girls’ College, Studio 57",
  osm: 645159024,
  site: [1749444.6, 5426019.3, 50.9],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-13, 8.6],
        [-11.8, -12.8],
        [-6.6, -12.8],
        [-6.6, -10.5],
        [-0.4, -10.5],
        [-0.3, -9],
        [7.2, -8.3],
        [7.2, -5.6],
        [15.3, -5.6],
        [15.2, 8.6],
        [12.7, 8.8],
        [12.6, 13.2],
        [-6.3, 13.2],
        [-6.3, 8.6],
      ]),
      high: 14,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    lowPart(b, glass);
    room(b, glass);
    roofs(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
