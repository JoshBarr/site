import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Span } from "./elevation";
import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 20 Kelburn Parade: the dark house with white windows, under a pale hipped
// roof. It has a turret of eight sides at its northern corner, with a cap of
// its own, and a balcony across the front that's glazed at its uphill end.
//
// All of it is modelled. Its plan, its roofs and the windows of all four sides
// are off the council's survey of 2022. The aerial photo of 2025 shows it the
// same.
//
// Guessed: what's at the back of the balcony, and under the porch on its north
// side. A tree hides the foot of the turret, so its lower windows are only as
// high as those beside them.

const PAINTS = {
  wall: 0x565656,
  joint: 0x454545,
  trim: 0xc8c8c8,
  roof: 0xaaaaaa,
  rib: 0x9c9c9c,
  cap: 0xbababa,
  ribs: 0.95,
  every: 0.32,
};

const LOW = -2.2;

function roofs({ hip, slope, cap, gutter }: House) {
  hip({
    east: [-11.35, 3],
    south: [-3.95, 6.85],
    eave: 7.6,
    ridge: [
      [-6.3, 1.5],
      [-2.3, 1.5],
    ],
    top: 10,
    sides: "sw",
  });

  // Its corner by the turret stops inside it, or it would come out the front.
  const inside: Vec = [1.94, -2.86, 8.08];

  const [back, end]: Vec[] = [
    [-6.3, 1.5, 10],
    [-2.3, 1.5, 10],
  ];

  const northwest: Vec = [-11.35, -3.95, 7.6];
  const southeast: Vec = [3, 6.85, 7.6];

  slope(northwest, [1.9, -3.95, 7.6], inside, end, back);
  slope([3, -2.65, 7.6], southeast, end, inside);
  gutter([1.9, -3.95], [-11.35, -3.95], 7.6);
  gutter([3, 6.85], [3, -2.65], 7.6);
  cap(inside, end);
  cap(northwest, back);
  cap(southeast, end);

  slope([2.5, -1.6, 7.62], [2.5, 6.15, 7.62], [4.35, 6.15, 7], [4.35, -1.6, 7]);
  gutter([4.35, 6.15], [4.35, -1.6], 7);
}

/** Eight sides, of which five are clear of the house, from the uphill one. */
function turret({ b, at, front, bay }: House) {
  const middle: Span = [1.9, -2.65];

  const ring = (size: number, y: number) =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;

      return at(
        middle[0] + Math.cos(angle) * size,
        middle[1] + Math.sin(angle) * size,
        y
      );
    });

  const e = front(0);

  const round = Array.from({ length: 6 }, (_, i): Span => {
    const angle = ((1.5 - i) / 8) * Math.PI * 2;

    return [
      -middle[1] - Math.sin(angle) * 1.52,
      middle[0] + Math.cos(angle) * 1.52,
    ];
  });

  const sash = { inset: 0.27 };
  bay(e, round, {
    ...sash,
    foot: LOW,
    sill: 2.15,
    head: 3.9,
    top: 4.3,
    rails: [3.1],
    slim: true,
  });
  bay(e, round, {
    ...sash,
    foot: 4.4,
    sill: 5.5,
    head: 7.3,
    top: 7.75,
    rails: [6.5],
  });
  b.use(PAINTS.trim);
  b.loft([ring(1.62, 4.26), ring(1.62, 4.44)]);
  b.loft([ring(1.8, 7.66), ring(1.8, 7.84)]);
  b.use(PAINTS.roof);
  b.loft([ring(1.76, 7.84), ring(0.62, 8.72), ring(0.05, 8.95)], {
    caps: false,
  });
}

function balcony({ b, front, south, wall, window, door }: House) {
  const e = front(3.95);
  const parlour = { u: [-4.1, -1.5], y: [2.4, 4] } as const;
  wall(e, [-6, 1.35], [LOW, 5.5], { holes: [parlour] });

  // A box window, with a light each side of the big one.
  b.use(PAINTS.trim);
  e.block([-4.2, -1.4], [2.2, 4.15], 0.3, 0);

  for (const u of [
    [-4, -3.7],
    [-3.5, -2.1],
    [-1.9, -1.6],
  ] as const)
    window(
      e,
      { u, y: [2.42, 3.95] },
      { v: 0.28, wide: 0.07, slim: true, sill: false, rails: [3.4] }
    );

  b.use(PAINTS.trim);
  e.block([-6.05, 1.4], [4.12, 4.28], 0.08, 0);
  e.block([-6.05, 1.4], [5.44, 5.58], 0.09, -0.09);
  window(
    e,
    { u: [-5.8, -2.15], y: [5.68, 6.85] },
    { lights: 3, wide: 0.1, sill: false }
  );
  b.use(PAINTS.trim);

  for (const u of [-1.2, 1.25])
    e.block([u, u + 0.12], [5.5, 7], 0.06, -0.06, "upright");

  // The part that's open, and the wall behind it.
  const inner = front(2.6);
  wall(inner, [-6.45, 2.4], [LOW, 7.7], { ground: 4.3 });
  door(inner, [-1.8, -0.95], [4.3, 6.4], { light: 1.2 });
  window(inner, { u: [-0.35, 1.1], y: [5, 6.4] }, { lights: 2, slim: true });
  b.use(0x7a7a7a);
  e.block([-5.95, 1.3], [4.18, 4.3], -0.02, -1.3);

  const uphill = south(6);
  wall(uphill, [2.6, 3.95], [LOW, 7.1]);
  window(uphill, { u: [2.8, 3.75], y: [5.68, 6.85] }, { lights: 2 });
}

function north({
  b,
  north: facing,
  wall,
  window,
  door,
  slope,
  gutter,
  steps,
}: House) {
  const e = facing(-3.6);

  const sashes = [
    { u: [2.15, 2.85], y: [5.75, 7.35] },
    { u: [4.2, 4.85], y: [6.05, 7.4] },
    { u: [6.35, 7.2], y: [5.7, 7.4] },
    { u: [1.4, 2.2], y: [2.75, 3.85] },
    { u: [8.7, 9.4], y: [2, 4.05] },
  ] as const;

  const lit = { u: [7.65, 8.3], y: [2.95, 4.05] } as const;
  const small = { u: [6.4, 6.95], y: [2.8, 3.5] } as const;
  wall(e, [-0.7, 11], [LOW, 7.7], {
    holes: [...sashes, lit, small],
    every: 0.45,
  });

  for (const sash of sashes)
    window(e, sash, {
      rails: [(sash.y[0] + sash.y[1]) / 2],
      wide: 0.13,
      slim: sash.y[1] < 4.1,
    });

  window(e, lit, { rails: [3.7] });
  window(e, small, { slim: true });

  // The porch over the side door.
  slope(
    [-5.7, -5.1, 2.95],
    [-3.5, -5.1, 2.95],
    [-3.5, -3.6, 3.65],
    [-5.7, -3.6, 3.65]
  );
  gutter([-3.5, -5.1], [-5.7, -5.1], 2.95);
  door(e, [4.15, 5.05], [0.45, 2.55], { light: 0.9, paint: 0x6e6e6e });
  steps(e, [3.9, 5.3], [LOW, 0.45], [0, 1.2], 3, 0x808080);
  b.use(PAINTS.trim);

  for (const u of [3.62, 5.48])
    e.block([u, u + 0.1], [LOW, 2.95], 1.4, 1.3, "upright");
}

function south({ south: facing, wall, window }: House) {
  const e = facing(6.45);

  const panes = [
    { u: [-6.9, -6.35], y: [6.35, 7.3], lights: 1, rails: [] },
    { u: [-5.05, -4.3], y: [5.2, 7.2], lights: 1, rails: [5.85, 6.5] },
    { u: [-2.45, -0.8], y: [5.95, 7.4], lights: 2, rails: [6.75] },
    { u: [-8.65, -7.55], y: [2.85, 4.2], lights: 1, rails: [3.3, 3.75] },
  ] as const;

  wall(e, [-11, 2.6], [LOW, 7.7], { holes: panes, every: 0.45 });

  for (const { lights, rails, ...hole } of panes)
    window(e, hole, { lights, rails, wide: 0.14 });

  window(e, { u: [-10.1, -9.7], y: [2.95, 3.4] }, { slim: true });
  window(e, { u: [-0.95, -0.1], y: [3.15, 3.75] }, { slim: true });
}

/** The back door upstairs, with its landing, and two flights down from it. */
function behind({ b, back, wall, window, door, stair, railing }: House) {
  const e = back(-11);

  const sashes = [
    { u: [-1.4, -0.55], y: [6.1, 7.35] },
    { u: [2.45, 3.35], y: [6.05, 7.35] },
    { u: [3.75, 4.6], y: [6.05, 7.35] },
    { u: [-0.1, 0.4], y: [2.85, 3.5] },
  ] as const;

  wall(e, [-3.6, 6.45], [LOW, 7.7], { holes: sashes, every: 0.45 });

  for (const sash of sashes)
    window(e, sash, { rails: [(sash.y[0] + sash.y[1]) / 2], wide: 0.14 });

  door(e, [1.15, 2], [5.35, 7.3], { paint: 0x5e5e5e });
  door(e, [1.15, 2], [1.4, 3.4], { paint: 0x5e5e5e });
  b.use(0x8a8a8a);
  e.block([0.2, 3.6], [5.23, 5.35], 1.25, 0);
  e.block([6.1, 7.1], [3.48, 3.6], 2.4, 0.1);
  railing(e, [0.25, 5.35], [3.6, 5.35], 1.2, { every: 0.42 });
  stair(e, [6.1, 3.6], [3.6, 5.35], [0.15, 1.2], { count: 6 });
  stair(e, [3.6, 1.7], [6.1, 3.6], [1.35, 2.35], { count: 7, paint: 0x7c7c7c });
  b.use(PAINTS.trim);

  for (const [u, high] of [
    [0.25, 5.3],
    [3.5, 5.3],
    [7, 3.55],
  ])
    e.block([u, u + 0.1], [LOW, high], 1.24, 1.14, "upright");
}

export const kelburnParade20: Civic = {
  id: "kelburn-parade-20",
  name: "20 Kelburn Parade",
  osm: 650816795,
  site: [1748072.9, 5427812.6, 85.1],
  instead: "building",

  create() {
    const made = house(-24.06, PAINTS);

    for (const part of [roofs, turret, balcony, north, south, behind])
      part(made);

    return made.finish();
  },
};
