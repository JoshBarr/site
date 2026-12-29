import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import {
  arc,
  box,
  casement,
  type Frame,
  frame,
  level,
  patch,
  type Window,
} from "./orientalParts";
import { PaneBuilder } from "./shapes";
import { run } from "./southParts";
import type { Civic } from "./types";

// Inverleith, 306 Oriental Parade: flats of 1922 by Clere and Williams, five
// floors of peach plaster with a bow of sash windows on the right, arched
// doors onto a balcony at each floor on the left, and a deep bracketed
// cornice over the lot.
//
// Its front is off Pipjohn's photo of 2017 on Wikimedia Commons and the
// residents' association's of 2020, measured against the council's side photos
// of 2022. Its sides and back are off those side photos. The walls behind are
// the council's block, less the solid box it has for the balconies.
//
// Guessed: how far the bow stands out, and the lower flights of the fire
// stairs at the back, hidden by trees.

const WALL = 0x989898;
const TRIM = 0xb4b4b4;
const LEDGE = 0xa6a6a6;
const LEAD = 0x707070;
const PAINT = 0xbcbcbc;

/** The front, and each flat's floor, from the first above the street. */
const FRONT = 6.72;
const FLOORS = [4, 7, 10, 13] as const;
const EAVES = 15.95;

interface Kit {
  b: ModelBuilder;
  f: Frame;
  glass: PaneBuilder;
}

const SASH: Window = {
  paint: PAINT,
  rails: [0.52],
  top: [0.333, 0.667],
  wide: 0,
  sill: 0,
  frame: 0.07,
};

/** A flat on each floor: a balcony with an arched door, and the bow. */
function floors(kit: Kit) {
  const { b, f, glass } = kit;
  const wall = f.front(FRONT);

  // The bow is a ring of flat lengths: a window, a pier, a window.
  const line = [43.6, 39.3, 17.5, 10.9, -10.9, -17.5, -39.3, -43.6].map(
    (angle): Span =>
      arc([3.05, 5.09], [2.25, 2.25], [90 + angle, 90 + angle], 1)[0]
  );

  const path = line.map(([u, v]) => f.place(u, v));
  b.use(WALL);
  run(b, path, [
    [0, 4.32],
    [0, EAVES + 0.1],
  ]);

  const foot: readonly Span[] = [
    [-0.25, 4.05],
    [-0.05, 4.1],
    [-0.02, 4.2],
    [0.06, 4.24],
    [0.06, 4.34],
    [0, 4.38],
  ];

  b.use(LEAD);
  run(b, path, foot);

  for (const floor of FLOORS) {
    const sill = floor + 1.28;

    for (const i of [1, 3, 5]) {
      const e = f.wall(line[i], line[i + 1]);
      casement(
        e,
        glass,
        { u: [0.02, e.length - 0.02], y: [sill, sill + 1.55] },
        SASH
      );
    }

    b.use(LEDGE);
    run(b, path, [
      [0, sill - 0.22],
      [0.06, sill - 0.16],
      [0.13, sill - 0.1],
      [0.13, sill],
      [0, sill + 0.03],
    ]);

    balcony(kit, floor);
    casement(
      wall,
      glass,
      { u: [-2.98, -0.82], y: [floor + 0.02, floor + 2.6], rise: 0.88 },
      {
        paint: PAINT,
        trim: WALL,
        bars: [0.25, 0.5, 0.75],
        rails: [0.66],
        wide: 0,
        sill: 0,
        frame: 0.09,
        thin: 0.08,
        lit: 0.6,
      }
    );
    b.use(TRIM);
    wall.band(
      arc([-1.9, floor + 1.72], [1.16, 0.96], [180, 0], 8),
      0.1,
      0.12,
      0
    );
  }

  b.use(0x7c7c7c);
  patch(wall, [0.32, 0.38], [4, EAVES], 0.02);
}

/** A slab with a pale rim, and level bars between thin posts round it. */
function balcony({ b, f }: Kit, floor: number) {
  const [l, r, out] = [-4, -0.4, 7.66];
  b.use(LEAD);
  box(b, f, [l, r], [floor - 0.16, floor], [FRONT, out]);
  b.use(0x9a9a9a);

  const front = f.front(out - 0.02);
  const ends = [f.left(l + 0.02), f.right(r - 0.02)] as const;
  const [low, high] = [floor, floor + 0.98];

  const bars = (e: Elevation, [p, q]: Span, count: number) => {
    for (const way of [-1, 1]) {
      const face = ([a, c]: Span, [y, z]: Span) =>
        e.face(
          [
            [a, y, 0],
            [c, y, 0],
            [c, z, 0],
            [a, z, 0],
          ],
          [0, 0, way]
        );

      for (const y of [0.1, 0.32, 0.54, 0.76])
        face([p, q], [low + y, low + y + 0.045]);

      face([p, q], [high - 0.07, high]);

      for (let i = 0; i <= count; i++) {
        const u = p + ((q - p) * i) / count;
        face([u - 0.025, u + 0.025], [low, high]);
      }
    }
  };

  bars(front, [l, r], 5);
  bars(ends[0], [FRONT, out], 1);
  bars(ends[1], [-out, -FRONT], 1);
}

/** The street's floor: grooved plaster, a door, a window and a garage. */
function street({ b, f, glass }: Kit) {
  const wall = f.front(FRONT);
  const [l, r] = [-5.2, 6.09];
  const [foot, top] = [-0.7, 3.5];

  const holes = [
    { u: [-4.02, -2.88], y: [foot, 2.95] },
    { u: [-1.65, 1.1], y: [1.72, 3.15] },
    { u: [2.3, 5], y: [foot, 3.3] },
  ] satisfies { u: Span; y: Span }[];

  b.use(WALL);
  wall.skin([l, r], [foot, top], 0.05, holes, -0.12);
  patch(wall, [l, r], [4, EAVES + 0.1], 0);

  // The grooves stop at whatever's in their way.
  b.use(0x7a7a7a);

  for (let y = 0.1; y < 3.4; y += 0.42) {
    let from = l;

    for (const { u, y: span } of [...holes, { u: [r, r], y: [-9, 9] }]) {
      const hit = y > span[0] - 0.05 && y < span[1] + 0.05;

      if (!hit) continue;

      patch(wall, [from, u[0]], [y - 0.018, y + 0.018], 0.056);
      from = u[1];
    }
  }

  const [door, window, garage] = holes;
  casement(wall, glass, door, {
    paint: 0x5c5c5c,
    bars: [0.5],
    rails: [0.3, 0.78],
    wide: 0,
    sill: 0,
    frame: 0.12,
    v: -0.12,
    lit: 1,
  });
  casement(wall, glass, window, {
    paint: 0x5c5c5c,
    bars: [0.3, 0.7],
    rails: [0.7],
    wide: 0,
    sill: 0.08,
    frame: 0.09,
    thin: 0.1,
    out: 0.02,
    v: -0.1,
    lit: 1,
  });
  b.use(0x747474);
  patch(wall, garage.u, garage.y, -0.1);
  b.use(0x646464);

  for (let y = foot + 0.3; y < 3.2; y += 0.22)
    patch(wall, garage.u, [y - 0.012, y + 0.012], -0.09);

  // The name's band, between two dark discs.
  b.use(TRIM);
  wall.moulding(
    [l - 0.02, r + 0.02],
    [
      [0, 3.46],
      [0.09, 3.5],
      [0.09, 3.94],
      [0.15, 3.98],
      [0.15, 4.04],
      [0, 4.08],
    ]
  );
  b.use(0x5a5a5a);
  wall.letters("INVERLEITH", [-3.42, 3.56, 0.1], 0.3, {
    depth: 0.01,
    flat: true,
    weight: 0.13,
  });

  for (const u of [-4.86, -1.96]) wall.disc(u, 3.72, 0.13, 0.1, { sides: 10 });

  // Small brackets under the bow.
  b.use(LEAD);

  for (const u of [2.62, 3.48])
    wall.block([u - 0.14, u + 0.14], [3.98, 4.12], 0.34);
}

/** The cornice on the front and round both corners, on brackets. */
function cornice({ b, f }: Kit) {
  const wall = f.front(FRONT);

  const path = (
    [
      [-5.22, 1.9],
      [-5.22, FRONT],
      [6.08, FRONT],
      [6.08, 2.4],
    ] satisfies Span[]
  ).map(([u, v]) => f.place(u, v));

  b.use(TRIM);
  run(b, path, [
    [0, 15.86],
    [0.06, 15.9],
    [0.1, 16.02],
    [0.5, 16.06],
    [0.52, 16.2],
    [0.6, 16.3],
    [0.62, 16.42],
    [0, 16.5],
  ]);

  const count = 12;

  for (let i = 0; i < count; i++) {
    const u = -4.9 + (10.7 * i) / (count - 1);
    b.use(TRIM);
    wall.block([u - 0.09, u + 0.09], [15.72, 16.04], 0.44);

    if (i === count - 1) continue;

    b.use(0x6c6c6c);
    wall.disc(u + 0.485, 15.72, 0.13, 0.04, { sides: 8 });
  }

  // The flat roof, and the back of its low wall.
  b.use(0xa8a8a8);
  level(
    b,
    f,
    [
      [-5.2, 2],
      [6.06, 2.4],
      [6.06, FRONT],
      [-5.2, FRONT],
    ],
    16.46
  );
}

/** Its side to the lane, and the fire stairs down its back. */
function rest(kit: Kit) {
  const { b, f, glass } = kit;
  const near = f.right(6.06);
  const far = f.wall([5.15, 2.45], [5, -6.87]);
  const back = f.wall([4.98, -6.89], [-4.7, -6.74]);
  const plain: Window = { paint: PAINT, rails: [0.5], wide: 0.06, out: 0.04 };

  for (const floor of FLOORS) {
    casement(
      near,
      glass,
      { u: [-5.05, -4.3], y: [floor + 1.45, floor + 2.9] },
      plain
    );

    for (const [u, tall] of [
      [[3.85, 4.65], 1.55],
      [[6.5, 7.15], 1.4],
    ] satisfies [Span, number][])
      casement(
        far,
        glass,
        { u, y: [floor + 0.75, floor + 0.75 + tall] },
        plain
      );

    casement(
      back,
      glass,
      { u: [1.2, 2.2], y: [floor + 0.7, floor + 2.2] },
      plain
    );
    casement(
      back,
      glass,
      { u: [4.85, 5.55], y: [floor - 0.45, floor + 1.95] },
      { ...plain, rails: [0.4, 0.75], sill: 0 }
    );
  }

  casement(back, glass, { u: [2.9, 3.25], y: [10.7, 11.9] }, plain);

  // Each flight goes down to a landing at the end of the wall and back.
  const steps = ([p, y]: Span, [q, z]: Span, [near, far]: Span) => {
    const at = (u: number, up: number, v: number) => back.at([u, up, v]);

    for (const up of [-9, 9])
      b.quad(
        at((p + q) / 2, (y + z) / 2 + up, (near + far) / 2),
        at(p, y, near),
        at(q, z, near),
        at(q, z, far),
        at(p, y, far)
      );

    for (const v of [near, far])
      for (const [low, high] of [
        [-0.16, 0.02],
        [0.45, 0.5],
        [0.9, 0.97],
      ])
        for (const way of [-1, 1])
          back.face(
            [
              [p, y + low, v],
              [q, z + low, v],
              [q, z + high, v],
              [p, y + high, v],
            ],
            [0, 0, way]
          );
  };

  b.use(0xb0b0b0);

  for (const y of [12.45, 9.45, 6.45]) {
    steps([4.4, y], [5.75, y], [0.05, 1.1]);
    steps([5.75, y], [7.8, y - 1.5], [0.6, 1.1]);
    steps([7.8, y - 1.5], [8.8, y - 1.5], [0.05, 1.1]);
    steps([7.8, y - 1.5], [5.75, y - 3], [0.05, 0.55]);
  }

  b.use(0x8c8c8c);

  for (const u of [4.45, 8.75])
    back.block([u - 0.05, u + 0.05], [0, 12.4], 1.1, 1, "all");
}

const OUT = frame(new ModelBuilder(), -158.5).outline;

export const inverleith: Civic = {
  id: "inverleith",
  name: "Inverleith",
  osm: 331717799,
  site: [1750494.3, 5427492.1, 1.3],
  // Its front, that's drawn here with openings, and the balconies on it: one
  // solid box down to the ground in the council's block.
  gone: [
    {
      outline: OUT([
        [-5.4, 6.4],
        [6.3, 6.4],
        [6.3, 7.9],
        [-5.4, 7.9],
      ]),
      high: 16.8,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const kit = { b, f: frame(b, -158.5), glass };

    street(kit);
    floors(kit);
    cornice(kit);
    rest(kit);

    return { solid: b.build(), glass: glass.build() };
  },
};
