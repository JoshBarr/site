import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Truby King House in Melrose, built in 1924 for the founder of Plunket and
// its gardens: a long weatherboard bungalow with green trim, a sunroom and a
// deep verandah along its sunny side, and brick walls with little castle
// turrets round its terrace.
//
// The council's 2022 model has its walls and roofs. The verandah is cut into
// them by the bake (its place was read off the council's aerial photos of
// 2022, as most of the windows were), and has its deck, posts and glass doors
// here. The trim, the sunroom, the big window and the turrets are off Heritage
// New Zealand's photos.
//
// Guessed: how far the brick wall runs, which is off the 2025 aerial photo and
// is under trees at both ends, the number of its piers, and where the doors on
// the verandah are along it. There's no photo of the south side at all.

const WHITE = 0xc4c4c4;
const TRIM = 0x565656;
const LIGHT_TRIM = 0x7a7a7a;
const BRICK = 0x666666;
const CAPPING = 0x787878;
const DECK = 0x868686;
const LAMP_OFF = 0x808080;

/** The foot of what goes into the ground. */
const DEEP = -4;

const TERRACE = -0.4;
const FLOOR = 0.5;

/** A window's green frame, a flat board over it and a sill under it. */
function frame(side: Elevation, { u, y }: Opening, v = 0) {
  const { b } = side;
  const [l, r] = u;

  b.use(TRIM);
  side.surround({ u, y }, 0.11, v + 0.06, v);
  side.block([l - 0.2, r + 0.2], [y[1] + 0.08, y[1] + 0.17], v + 0.13, v);
  side.block([l - 0.16, r + 0.16], [y[0] - 0.1, y[0]], v + 0.12, v);
}

/** Casements side by side, each with small panes and a frame of its own. */
function casements(
  side: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y: [sill, head] }: Opening,
  count: number,
  {
    v = 0,
    bars = 2,
    rows = 4,
    foot = 0.07,
  }: { v?: number; bars?: number; rows?: number; foot?: number } = {}
) {
  const { b } = side;
  const wide = (r - l) / count;
  const low = sill + foot;

  for (let i = 0; i < count; i++) {
    const span: Span = [l + wide * i + 0.07, l + wide * (i + 1) - 0.07];

    side.glaze(
      glass,
      { u: span, y: [low, head - 0.07] },
      {
        v: v + 0.07,
        across: bars,
        rise: (head - 0.07 - low) / rows,
        from: low,
        lit: 0.8,
        glow: 0x90,
        seed: l + i,
      }
    );
  }

  b.use(LIGHT_TRIM);

  for (let i = 0; i <= count; i++) {
    const u = l + wide * i;
    side.block([u - 0.07, u + 0.07], [low, head - 0.07], v + 0.1, v);
  }

  side.block([l - 0.07, r + 0.07], [head - 0.07, head], v + 0.1, v);
  side.block([l - 0.07, r + 0.07], [sill, low], v + 0.1, v);
}

/** Green boards up both slopes of a gable. */
function verge(side: Elevation, line: readonly Span[], v: number) {
  side.b.use(TRIM);
  side.band(
    line.map(([u, y]): Span => [u, y - 0.2]),
    0.24,
    v + 0.05,
    v - 0.05
  );
}

/** A square pier with a turret's crown: corbels, slots and battlements. */
function turret(
  b: ModelBuilder,
  [x, z]: Place,
  foot: number,
  top: number,
  half = 0.3
) {
  const box = (wide: number, low: number, high: number) =>
    b.box([x - wide, low, z - wide], [x + wide, high, z + wide]);

  b.use(BRICK);
  box(half, foot, top - 0.34);
  b.use(CAPPING);
  box(half + 0.09, top - 0.34, top - 0.24);
  b.use(BRICK);
  box(half + 0.04, top - 0.24, top - 0.12);

  for (const i of [-1, 0, 1])
    for (const k of [-1, 0, 1]) {
      if (!i && !k) continue;
      const [dx, dz] = [i * (half - 0.04), k * (half - 0.04)];
      b.box(
        [x + dx - 0.075, top - 0.12, z + dz - 0.075],
        [x + dx + 0.075, top, z + dz + 0.075]
      );
    }

  // Slots between the bricks.
  b.use(0x3a3a3a);

  for (const y of [top - 0.52, top - 0.78])
    for (const k of [-0.5, 0.5]) {
      const at = half * k;
      const out = half + 0.01;

      if (y < foot + 0.1) continue;
      b.box([x - out, y, z + at - 0.05], [x + out, y + 0.12, z + at + 0.05]);
      b.box([x + at - 0.05, y, z - out], [x + at + 0.05, y + 0.12, z + out]);
    }
}

/** A wall of brick between two places, with a sloping top and a capping. */
function brick(
  b: ModelBuilder,
  [p, high]: readonly [Place, number],
  [q, low]: readonly [Place, number],
  half = 0.14
) {
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [dx, dz] = [-(q[1] - p[1]) / long, (q[0] - p[0]) / long];

  for (const [hex, wide, from, to] of [
    [BRICK, half, DEEP, -0.07],
    [CAPPING, half + 0.04, -0.07, 0.02],
  ]) {
    const section = ([x, z]: Place, top: number): Vec[] =>
      [
        [-wide, from === DEEP ? DEEP : top + from],
        [wide, from === DEEP ? DEEP : top + from],
        [wide, top + to],
        [-wide, top + to],
      ].map(([out, y]): Vec => [x + dx * out, y, z + dz * out]);

    b.use(hex);
    b.loft([section(p, high), section(q, low)]);
  }
}

/** The long sunny side: the sunroom, the verandah and the big window. */
function sunny(b: ModelBuilder, glass: PaneBuilder) {
  const side = new Elevation(b, [13.79, -0.41], [0.28, -16.92]);

  b.use(TRIM);
  side.block([-0.55, 21.85], [3.2, 3.36], 0.58, 0.4);

  // Rows of small panes, right up to the eaves.
  const [sill, head] = [1.62, 3.05];
  casements(side, glass, { u: [0.25, 1.05], y: [sill, head] }, 2, { v: 0.03 });
  casements(side, glass, { u: [1.25, 4.65], y: [sill, head] }, 4, {
    v: 0.03,
    bars: 3,
  });
  casements(side, glass, { u: [4.85, 5.65], y: [sill, head] }, 2, { v: 0.03 });
  b.use(TRIM);
  side.block([0.1, 5.8], [sill - 0.1, sill], 0.17);
  b.use(WHITE);
  side.block([-0.06, 0.12], [-1, 3.2], 0.05);
  side.block([5.7, 5.9], [-1, 3.2], 0.05);

  verandah(side, glass);

  // Four tall casements, with a light over each.
  const [l, r] = [17.1, 20.3];
  casements(side, glass, { u: [l, r], y: [0.8, 2.28] }, 4, {
    v: 0.03,
    bars: 1,
    rows: 1,
  });
  casements(side, glass, { u: [l, r], y: [2.28, 3] }, 4, {
    v: 0.03,
    bars: 1,
    rows: 1,
  });
  frame(side, { u: [l - 0.07, r + 0.07], y: [0.8, 3] }, 0.02);
  b.use(WHITE);
  side.block([21.2, 21.38], [-1, 3.2], 0.05);
}

/** The deck, its posts and the glass doors behind. */
function verandah(side: Elevation, glass: PaneBuilder) {
  const { b } = side;
  const [l, r] = [5.9, 16.4];
  const back = -1.35;

  b.use(DECK);
  side.block([l + 0.03, r - 0.03], [-1, FLOOR], 0.12, back + 0.02);
  b.use(WHITE);
  side.block([l, r], [-1, FLOOR - 0.06], 0.15);

  // Brick steps up to it from the terrace.
  b.use(CAPPING);

  for (const [i, out] of [1.5, 1.15, 0.8, 0.45].entries())
    side.block(
      [7 + i * 0.06, 10.4 - i * 0.06],
      [-1, -0.22 + i * 0.18],
      out,
      0.1
    );

  // Over the posts the wall's a white beam.
  b.use(WHITE);
  side.block([l - 0.05, r + 0.05], [2.78, 3.2], 0.05);

  for (let k = 0; k <= 4; k++) {
    const u = l + 0.08 + ((r - l - 0.16) * k) / 4;
    b.use(WHITE);
    side.block([u - 0.13, u + 0.13], [FLOOR, 2.62], 0.06, -0.2);
    b.use(TRIM);
    side.block([u - 0.17, u + 0.17], [2.6, 2.79], 0.1, -0.24);
  }

  for (const [from, to, count] of [
    [6.9, 9.3, 4],
    [11.9, 15, 4],
  ]) {
    casements(side, glass, { u: [from, to], y: [FLOOR + 0.02, 2.62] }, count, {
      v: back + 0.03,
      rows: 5,
      foot: 0.5,
    });
    b.use(TRIM);
    side.block([from - 0.15, to + 0.15], [2.62, 2.74], back + 0.15, back);
  }

  // A round lamp hangs at the middle, and is on in the evening.
  b.use(LAMP_OFF, 0xffffff);
  const lamp = side.at([10.6, 2.5, -0.6]);
  b.box(
    [lamp[0] - 0.09, lamp[1], lamp[2] - 0.09],
    [lamp[0] + 0.09, lamp[1] + 0.18, lamp[2] + 0.09]
  );
}

/** The end toward the drive: two gables, and a wing over the garage. */
function drive(b: ModelBuilder, glass: PaneBuilder) {
  const side = new Elevation(b, [0.3, -17.6], [-14.3, -5.8]);
  const [main, bay, wing] = [-0.47, 0.33, -0.04];

  verge(
    side,
    [
      [-0.35, 3.3],
      [5.65, 5.64],
      [8.4, 4.76],
    ],
    -0.08
  );
  verge(
    side,
    [
      [4.35, 3.45],
      [8.45, 4.8],
      [12.2, 3.5],
    ],
    0.72
  );
  b.use(TRIM);
  side.block([4.3, 4.7], [3.28, 3.42], 0.78, -0.3);
  side.block([12.1, 19.1], [3.3, 3.45], 0.42, 0.28);

  // A slatted vent up in the taller gable.
  b.use(0x3e3e3e);
  side.block([5.1, 5.3], [4.62, 5.1], main + 0.04, main);

  casements(side, glass, { u: [0.75, 1.4], y: [1.85, 2.9] }, 1, {
    v: main,
    rows: 3,
  });
  frame(side, { u: [0.68, 1.47], y: [1.85, 2.9] }, main);
  frame(side, { u: [4, 4.6], y: [1.92, 2.92] }, main);

  // The bay's narrow side has a window too.
  const cheek = new Elevation(b, side.place(4.88, main), side.place(4.88, bay));
  casements(cheek, glass, { u: [0.17, 0.63], y: [1.7, 2.95] }, 1, {
    v: 0.03,
    rows: 4,
  });

  frame(side, { u: [8.2, 10.2], y: [1.32, 3.22] }, bay);
  frame(side, { u: [10.4, 10.8], y: [1.62, 2.52] }, bay);
  frame(side, { u: [12.8, 14.7], y: [1.72, 3.12] }, wing);
  frame(side, { u: [16.15, 17.35], y: [1.72, 3.12] }, wing);

  // Downpipes, and the board over the garage.
  b.use(WHITE);

  for (const [u, v] of [
    [7, bay],
    [11.85, bay],
    [18.4, wing],
  ])
    side.block([u - 0.04, u + 0.04], [-1.6, 3.4], v + 0.1, v);

  b.use(TRIM);
  side.block([12.3, 17.7], [0.42, 0.6], 0.42, wing);
}

/** The other gables and gutters, and what stands on the roof. */
function rest(b: ModelBuilder) {
  const south = new Elevation(b, [3.8, 7.7], [13.8, -0.4]);
  verge(
    south,
    [
      [2.3, 3.85],
      [7.42, 5.64],
      [13.4, 3.35],
    ],
    0.38
  );
  frame(south, { u: [6.85, 8.35], y: [1.52, 2.52] }, 0.03);
  frame(south, { u: [8.75, 12.25], y: [1.42, 2.82] }, 0.03);

  const east = new Elevation(b, [7.5, 11], [12, 7.4]);
  verge(
    east,
    [
      [0.55, 3.35],
      [2.92, 4.42],
      [6.3, 3.3],
    ],
    0.42
  );
  frame(east, { u: [2.05, 3.7], y: [1.62, 2.52] }, 0.03);

  const low = new Elevation(b, [3.5, 16], [8.7, 11.7]);
  b.use(TRIM);
  low.block([-0.6, 6.9], [2.6, 2.75], 0.58, 0.42);
  frame(low, { u: [2.35, 4.5], y: [1.52, 2.72] }, 0.03);

  const west = new Elevation(b, [-0.8, 10.8], [3.5, 16]);
  verge(
    west,
    [
      [-0.55, 2.75],
      [3.28, 4.3],
      [7.25, 2.75],
    ],
    0.5
  );

  const end = new Elevation(b, [-14.5, -6.1], [-10.7, -1.5]);
  verge(
    end,
    [
      [-0.3, 3.45],
      [2.96, 4.38],
      [6.45, 3.35],
    ],
    0.52
  );

  // Two white vents.
  b.use(WHITE);

  for (const [x, z, y] of [
    [-2.4, -11.6, 5.2],
    [2.4, 12.4, 3.8],
  ]) {
    b.box([x - 0.2, y - 0.5, z - 0.2], [x + 0.2, y + 0.5, z + 0.2]);
    b.box([x - 0.32, y + 0.5, z - 0.32], [x + 0.32, y + 0.6, z + 0.32]);
  }
}

/** The brick terrace, its walls and turrets, and the steps from the drive. */
function garden(b: ModelBuilder) {
  const side = new Elevation(b, [13.79, -0.41], [0.28, -16.92]);
  const corner = side.place(0, 0);
  const inner: Place = [9.2, 3.4];

  // Along the edge of the bank, with where each place meets the house.
  const edge: (readonly [Place, Place])[] = [
    [[12.3, 7], inner],
    [[13.6, 4.2], inner],
    [[15, 0.6], corner],
    [[15.1, -2.1], side.place(0.5, 0)],
    [[13.6, -5.2], side.place(3.8, 0)],
    [[11.4, -7.9], side.place(7.4, 0)],
    [[8.6, -11.2], side.place(11.6, 0)],
    [[5.8, -14.7], side.place(16.1, 0)],
    [[3.6, -17.2], side.place(19.5, 0)],
  ];

  const top = TERRACE + 0.35;

  for (let i = 1; i < edge.length; i++) {
    const [[p, near], [q, far]] = [edge[i - 1], edge[i]];
    b.use(0x707070);
    flat(b, near === far ? [p, q, far] : [p, q, far, near], TERRACE);
    brick(b, [p, top], [q, top]);
  }

  const [last, home] = edge[edge.length - 1];
  brick(b, [last, top], [home, top]);

  edge.forEach(([at], i) => {
    if (i) turret(b, at, DEEP, TERRACE + (i % 3 ? 0.8 : 1.4), 0.24);
  });

  // Up from the drive, beside a wall that falls with them from a turret.
  const steps = new Elevation(b, [-5.4, -24.3], [-6.5, -28.4]);
  const count = 8;
  b.use(BRICK);

  for (let i = 0; i < count; i++) {
    const u = 0.5 * i;
    const y = -2.2 - 0.19 * i;
    side.b.loft(
      [0, 1.3].map((v): Vec[] => [
        steps.at([u, y - 1.2, -v]),
        steps.at([u + 0.5, y - 1.2, -v]),
        steps.at([u + 0.5, y, -v]),
        steps.at([u, y, -v]),
      ])
    );
  }

  const wall = (u: number) => steps.place(u, -1.5);
  turret(b, wall(0), DEEP - 1, -0.95, 0.36);
  brick(b, [wall(0.2), -1.55], [wall(4.6), -3.25], 0.17);
  brick(b, [steps.place(0, 0.15), -1.9], [steps.place(4.2, 0.15), -3.5], 0.12);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  sunny(b, glass);
  drive(b, glass);
  rest(b);
  garden(b);

  return { solid: b.build(), glass: glass.build() };
}

export const trubyKingHouse: Civic = {
  id: "trubyKingHouse",
  name: "Truby King House",
  osm: 556378411,
  site: [1749705.2, 5424208, 131.9],
  create,
};
