import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { sashed } from "./lowerCubaParts";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { DOWN, joints, leads } from "./wakefieldParts";
import { hangingSign } from "./warehouseParts";

// The low warehouse at 25 to 29 Allen Street, by Bernard Johns for Allen Street
// Buildings Limited in the 1930s: a plain front of pale slabs in an Art Deco
// way, three wide windows under one long ledge, vents behind patterned grilles,
// a street floor open from side to side, and the offices' door in a tall panel
// at the right.
//
// The council's block has the walls and roofs. The front was measured off its
// aerial photo (2022), with the edges of agents' photos of the building next
// door (Bayleys, 2019, and Colliers, 2024) for its slabs, its windows' depth
// and its round sign. No photo of the whole front was found.
//
// Guessed: how far things stand out, the pattern in the grilles and over the
// door, and all of the street floor. Its signs are left blank.

const SLAB = 0x8e8e8e;
const JOINT = 0x747474;
const PALE = 0xb6b6b6;
const SHADE = 0x6a6a6a;
const DARK = 0x464646;
const FRAME = 0x5a5a5a;

const GLASS = 0.08;
const FACE = 0.26;

/** The offices' door is in a part that stands a little further out. */
const TOWER = 0.38;

const SPAN: Span = [0, 12.66];
const SPLIT = 10.62;

const WINDOWS: readonly Span[] = [
  [1.3, 3.3],
  [4.25, 6.25],
  [7.2, 9.2],
];

const PANES: Span = [5.5, 6.85];
const VENTS: Span = [3.85, 4.4];

/** Chevrons side by side in a sunk grille. */
function grille(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = wall;
  b.use(DARK);
  patch(wall, [l, r], [low, high], v + 0.01);
  b.use(SLAB);
  const count = Math.round((r - l) / 0.28);
  const wide = (r - l) / count;
  const thick = 0.05;

  for (let i = 0; i < count; i++) {
    const u = l + wide * i;

    for (const [p, q] of [
      [u, u + wide / 2],
      [u + wide, u + wide / 2],
    ])
      wall.face(
        [
          [p, low, v + 0.03],
          [q, high - thick, v + 0.03],
          [q, high, v + 0.03],
          [p, low + thick * 2, v + 0.03],
        ],
        [0, 0, 1]
      );
  }

  for (const y of [low - 0.04, high + 0.04])
    bar(wall, [l - 0.08, r + 0.08], around(y, 0.04), v + 0.07, v);
}

function upper(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const holes = WINDOWS.map((u): Opening => ({ u, y: PANES }));

  b.use(SLAB);
  wall.skin([SPAN[0], SPLIT], [3.1, 8.62], FACE, holes, 0.02);
  joints(wall, [SPAN[0], SPLIT], [3.62, 4.62, 5.42, 7.9], {
    v: FACE + 0.012,
    holes,
    tone: JOINT,
    blocks: 1.32,
    thick: 0.022,
  });

  for (const hole of holes) {
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: FRAME,
      meet: 0,
      frame: 0.07,
      lit: 0.4,
    });
    leads(wall, hole, {
      v: GLASS + 0.035,
      up: [0.25, 0.5, 0.75],
      across: [[6.42]],
      wide: 0.06,
    });
    grille(wall, hole.u, VENTS, FACE);
    b.use(PALE);
    bar(
      wall,
      [hole.u[0] - 0.1, hole.u[1] + 0.1],
      [PANES[0] - 0.1, PANES[0]],
      FACE + 0.08,
      0.1
    );
  }

  // One ledge over all three, thin at its edge.
  b.use(PALE);
  wall.moulding(
    [1.12, 9.76],
    [
      [FACE, 6.92],
      [FACE + 0.5, 6.98],
      [FACE + 0.5, 7.12],
      [FACE, 7.22],
    ]
  );
  b.use(SLAB);
  bar(wall, [1.12, 9.76], [7.3, 7.38], FACE + 0.06, FACE);
  bar(wall, [1.12, 9.76], [7.5, 7.58], FACE + 0.06, FACE);

  b.use(PALE);
  wall.block([SPAN[0], SPLIT], [8.54, 8.76], FACE + 0.05, -0.28);
}

function tower(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const span: Span = [SPLIT, SPAN[1]];
  const middle = 11.62;
  const panel: Opening = { u: [11.0, 12.24], y: [5.6, 8.1] };
  const door: Opening = { u: [11.05, 12.2], y: [DOWN, 2.2] };

  b.use(SLAB);
  wall.skin(span, [DOWN, 8.86], TOWER, [panel, door], FACE - 0.08);
  wall.face(
    [
      [SPLIT, DOWN, 0.02],
      [SPLIT, DOWN, TOWER],
      [SPLIT, 8.86, TOWER],
      [SPLIT, 8.86, 0.02],
    ],
    [-1, 0, 0]
  );
  joints(wall, span, [2.8, 3.62, 4.62, 5.42], {
    v: TOWER + 0.012,
    tone: JOINT,
    thick: 0.022,
  });

  // The panel's own back, with ribs that run up it.
  b.use(0x828282);
  patch(wall, panel.u, panel.y, FACE - 0.08);
  b.use(0x9a9a9a);

  for (const u of [11.3, 11.62, 11.94])
    wall.block(around(u, 0.05), panel.y, FACE + 0.02, FACE - 0.08, "upright");

  b.use(PALE);
  wall.disc(middle, 4.05, 0.3, TOWER + 0.12, { sides: 16, back: TOWER });
  b.use(SHADE);
  wall.disc(middle, 4.05, 0.19, TOWER + 0.13, { sides: 12 });
  b.use(PALE);
  wall.block([SPLIT - 0.04, SPAN[1]], [8.8, 9.0], TOWER + 0.06, -0.28);

  // The door, its fanlight's bars like a rising sun.
  sashed(
    wall,
    glass,
    { u: door.u, y: [-0.42, 2.2] },
    {
      v: GLASS,
      paint: SHADE,
      meet: 0,
      frame: 0.12,
      lit: 1,
      glow: 0x74,
    }
  );
  b.use(SHADE);
  bar(wall, door.u, [1.62, 1.74], GLASS + 0.05, GLASS);
  patch(wall, around(middle, 0.05), [-0.42, 1.65], GLASS + 0.035);
  wall.block(door.u, [DOWN, -0.42], TOWER - 0.03, 0.02);
  b.use(PALE);

  for (const turn of [-1, -0.5, 0, 0.5, 1]) {
    const [du, dy] = [Math.sin(turn) * 0.44, Math.cos(turn) * 0.42];

    wall.face(
      [
        [middle - 0.02, 2.36, TOWER + 0.03],
        [middle + 0.02, 2.36, TOWER + 0.03],
        [middle + du + 0.03, 2.36 + dy, TOWER + 0.03],
        [middle + du - 0.03, 2.36 + dy, TOWER + 0.03],
      ],
      [0, 0, 1]
    );
  }

  bar(wall, [11.0, 12.25], [2.24, 2.36], TOWER + 0.12, TOWER);
}

/** A wide opening, glass across most of it and planters along its foot. */
function streetFloor(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const whole: Span = [0.3, 10.3];
  b.use(SLAB);
  wall.skin(
    [SPAN[0], SPLIT],
    [DOWN, 3.12],
    FACE,
    [{ u: whole, y: [DOWN, 2.95] }],
    0.02
  );
  b.use(DARK);

  for (const u of [0.33, 3.48, 7.07, 10.28])
    wall.block(around(u, 0.1), [DOWN, 2.95], GLASS + 0.09, 0.02, "upright");
  bar(wall, whole, [DOWN, -0.46], GLASS + 0.09, 0.02);

  for (const [i, u] of (
    [
      [0.35, 3.4],
      [3.55, 7.0],
      [7.15, 10.25],
    ] satisfies Span[]
  ).entries()) {
    const hole: Opening = { u, y: [-0.48, 2.9] };
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: DARK,
      meet: 0,
      frame: 0.1,
      lit: 1,
      glow: 0x72,
      seed: i + 4,
    });
    leads(wall, hole, {
      v: GLASS + 0.035,
      up: [0.25, 0.5, 0.75],
      across: [[2.25]],
      wide: 0.09,
    });
  }

  b.use(PALE);
  bar(wall, whole, [2.95, 3.12], FACE + 0.1, FACE);

  for (const u of [
    [0.6, 3.1],
    [7.4, 9.9],
  ] satisfies Span[]) {
    b.use(SHADE);
    wall.block(u, [DOWN, 0.12], FACE + 0.5, FACE + 0.14);
    // A clipped hedge in it.
    b.use(0x5a5a5a);
    wall.moulding(
      [u[0] + 0.06, u[1] - 0.06],
      [
        [FACE + 0.2, 0.1],
        [FACE + 0.46, 0.1],
        [FACE + 0.48, 0.34],
        [FACE + 0.42, 0.43],
        [FACE + 0.26, 0.44],
        [FACE + 0.2, 0.36],
      ]
    );
  }

  hangingSign(wall, [0.2, 3.3], {
    from: FACE + 0.1,
    wide: 0.8,
    tall: 0.75,
    board: 0x545454,
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, [-8.15, -8.95], [-13.58, 2.52]);

  upper(wall, glass);
  tower(wall, glass);
  streetFloor(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const allen25: Civic = {
  id: "allen-25",
  name: "Allen Street Buildings, 25 to 29 Allen Street",
  osm: 293131770,
  site: [1749246.7, 5427142.2, 3],
  create,
};
