import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { ruled, strip } from "./chapelParts";
import type { Elevation, Span } from "./elevation";
import type { Place } from "./plan";
import { boarded, chimney, panelled, roof, sash } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Rita Angus's cottage at 194a Sydney Street West, 1877, where she painted
// from 1955 until 1970: cream boards and red iron in the bottom of a gully,
// with a verandah in the corner of its L.
//
// All of it is modelled, as the council's block fills in the verandah. Its plan
// and its heights are off that block of 2022. The studio's end, the verandah
// and its steps are off photos on Heritage New Zealand's list by Karen Astwood
// (2010), Margaret Cochran and Tatum Hoskin (2020).
//
// Guessed: the side to the south-west, blank as it's hard against the bank,
// and just how the lean-to at the back joins on.

const WALL = 0x9c9c9c;
const JOINT = 0x727272;
const TRIM = 0xc8c8c8;
const IRON = 0x646464;
const RIB = 0x545454;
const SASH = 0x464646;
const DOOR = 0x464646;
const PANEL = 0x525252;
const BRICK = 0x545454;
const FLOOR = 0x747474;
const STEEL = 0xb0b0b0;

const BOARDS = { wall: WALL, joint: JOINT, trim: 0xa8a8a8, every: 0.21 };
const FRAME = { trim: TRIM, bars: SASH, across: 2, up: 2, glow: 0x6c };

const SHEET = { paint: IRON, line: RIB, ribs: 0.24, under: 0x9c9c9c };

/** `over` to the north-east, and `out` to the south-east, down the gully. */
const on = (over: number, out: number): Place => [
  over * 0.7976 + out * 0.6031,
  -over * 0.6031 + out * 0.7976,
];

const at = (over: number, out: number, y: number): Vec => {
  const [x, z] = on(over, out);

  return [x, y, z];
};

const LOW = -3.8;
const EAVE = 4.02;
const RIDGE = 5;

/** Its walls: the studio runs out from the west end of the house. */
const WEST = -4.72;
const EAST = 5;
const REAR = -2.95;
const FRONT = 1.66;
const CORNER = -0.13;
const STUDIO = 5.62;

/** The verandah's floor, and as far as it comes out. */
const DECK = 1;
const EDGE = 2.78;

function house(b: ModelBuilder, glass: PaneBuilder) {
  const [w, e, n, m, c, s] = [
    WEST - 0.2,
    EAST + 0.2,
    REAR - 0.2,
    FRONT + 0.2,
    CORNER + 0.2,
    STUDIO + 0.2,
  ];

  const half = (m - n) / 2;
  const middle = (m + n) / 2;
  const spine = (w + c) / 2;
  const across = c - spine;

  const eave = (over: number, out: number) => at(over, out, EAVE);
  const east = at(e - half, middle, RIDGE);
  const bend = at(spine, middle, RIDGE);
  const south = at(spine, s - across, RIDGE);

  for (const piece of [
    [eave(w, n), eave(e, n), east, bend],
    [eave(e, n), eave(e, m), east],
    [eave(e, m), eave(c, m), bend, east],
    [eave(c, m), eave(c, s), south, bend],
    [eave(c, s), eave(w, s), south],
    [eave(w, s), eave(w, n), bend, south],
  ])
    roof(b, piece, SHEET);

  // The flashing along the ridges.
  b.use(IRON);
  b.sides = 6;

  for (const [p, q] of [
    [east, bend],
    [bend, south],
    [east, eave(e, n)],
    [east, eave(e, m)],
    [south, eave(c, s)],
    [south, eave(w, s)],
  ])
    b.cylinder(p, q, 0.05);

  const end = ruled(b, on(WEST, STUDIO), on(CORNER, STUDIO));
  const door = ruled(b, on(CORNER, STUDIO), on(CORNER, FRONT));
  const long = ruled(b, on(CORNER, FRONT), on(EAST, FRONT));
  const side = ruled(b, on(EAST, FRONT), on(EAST, REAR));
  const back = ruled(b, on(EAST, REAR), on(WEST, REAR));
  const bank = ruled(b, on(WEST, REAR), on(WEST, STUDIO));

  const walls: [Elevation, Span][] = [
    [end, [WEST, CORNER]],
    [door, [-STUDIO, -FRONT]],
    [long, [CORNER, EAST]],
    [side, [-FRONT, -REAR]],
    [back, [-EAST, -WEST]],
    [bank, [REAR, STUDIO]],
  ];

  for (const [face, span] of walls) {
    boarded(face, span, [LOW, EAVE], BOARDS);
    b.use(0xa8a8a8);
    face.block(
      [span[0] - 0.1, span[1] + 0.1],
      [EAVE - 0.13, EAVE - 0.03],
      0.26,
      0.14
    );
  }

  sash(end, glass, { u: [-2.87, -2.02], y: [1.86, 3.44] }, FRAME);
  sash(long, glass, { u: [1.7, 2.56], y: [1.62, 3.2] }, FRAME);
  sash(side, glass, { u: [-0.35, 0.5], y: [1.75, 3.3] }, FRAME);

  // Plank doors to the space underneath.
  planks(end, [-1.35, -0.3], [-2.6, 0.45], WALL);
  planks(side, [-1.35, -0.7], [-0.6, 0.3], WALL);

  // The front door, open under its light, and the studio's name beside it.
  panelled(door, [-2.62, -1.8], [DECK + 0.05, 2.95], {
    door: DOOR,
    panel: PANEL,
    trim: TRIM,
  });
  b.use(STEEL);
  long.block([2.95, 3.65], [2.3, 2.5], 0.03, 0);
  b.use(SASH);
  long.letters("FERNBANK STUDIO", [3.3, 2.4, 0.03], 0.075, { flat: true });

  chimney(b, (p, q) => on(-3.1 + p * 0.3, 0.8 + q * 0.3), [4.2, 5.75], {
    brick: BRICK,
    pot: 0x4c4c4c,
  });
}

/** A door of upright planks, the grey of what it's in. */
function planks(e: Elevation, [l, r]: Span, [foot, top]: Span, paint: number) {
  const { b } = e;
  b.use(paint);
  e.block([l, r], [foot, top], 0.045, 0);
  b.use(paint - 0x2a2a2a);
  const n = Math.round((r - l) / 0.17);

  for (let i = 0; i <= n; i++) {
    const u = l + ((r - l) * i) / n;
    strip(e, [u - 0.009, u + 0.009], [foot, top], 0.05);
  }
}

/** Under a roof of its own, with steps down the east end of it. */
function verandah(b: ModelBuilder) {
  const top = 1.55;
  const front = ruled(b, on(CORNER, EDGE), on(EAST, EDGE));
  const low = 3.42;

  roof(
    b,
    [
      at(CORNER - 0.1, EDGE + 0.2, low),
      at(EAST + 0.2, EDGE + 0.2, low),
      at(EAST + 0.2, FRONT, 3.78),
      at(CORNER - 0.1, FRONT, 3.78),
    ],
    SHEET
  );

  // The beam along it, and the rafters under it.
  b.use(TRIM);
  front.block([CORNER, EAST], [low - 0.17, low - 0.04], 0.05, -0.05);

  for (let i = 0; i <= 5; i++) {
    const u = CORNER + 0.05 + ((EAST - CORNER - 0.1) * i) / 5;
    front.block([u - 0.03, u + 0.03], [low - 0.1, low - 0.03], 0, FRONT - EDGE);
  }

  // Where the floor stops for the steps.
  const stop = 3;
  const foot = -0.62;
  b.use(FLOOR);
  front.block([CORNER, stop], [DECK - 0.1, DECK], 0.05, FRONT - EDGE);
  b.use(WALL);
  front.block([CORNER, stop], [LOW, DECK - 0.1], 0, -0.06);
  b.use(0x4a4a4a);

  for (const y of [-0.2, 0.1, 0.4])
    strip(front, [CORNER, stop], [y, y + 0.06], 0.01);

  const steps = 8;
  const [run, rise] = [(EAST - stop) / steps, (DECK - foot) / steps];

  for (let i = 0; i < steps; i++) {
    b.use(FLOOR);
    front.block(
      [stop + run * i, stop + run * (i + 1)],
      [LOW, DECK - rise * (i + 1)],
      -0.05,
      FRONT - EDGE + 0.05
    );
  }

  // The sloping board beside them.
  b.use(TRIM);
  front.face(
    [
      [stop, DECK - 0.5, 0.01],
      [EAST, foot - 0.5, 0.01],
      [EAST, foot + 0.08, 0.01],
      [stop, DECK + 0.08, 0.01],
    ],
    [0, 0, 1]
  );

  for (const u of [CORNER + 0.05, stop, EAST - 0.05])
    front.block(
      [u - 0.05, u + 0.05],
      [u > stop ? -1.2 : DECK, low - 0.1],
      0.05,
      -0.05
    );

  // Its rail, level and then down with the steps.
  const drop = (u: number) =>
    Math.max(0, u - stop) * ((DECK - foot) / (EAST - stop));

  for (const [l, r] of [
    [CORNER, stop],
    [stop, EAST],
  ])
    for (const [y, deep] of [
      [top + 0.3, 0.07],
      [DECK + 0.12, 0.05],
    ]) {
      const [p, q] = [y - drop(l), y - drop(r)];
      front.shape(
        [
          [l, p - deep],
          [r, q - deep],
          [r, q],
          [l, p],
        ],
        0.03,
        -0.03
      );
    }

  const n = 34;

  for (let i = 1; i < n; i++) {
    const u = CORNER + ((EAST - CORNER) * i) / n;
    const down = drop(u);
    front.block(
      [u - 0.014, u + 0.014],
      [DECK + 0.1 - down, top + 0.26 - down],
      0.014,
      -0.014,
      "upright"
    );
  }
}

/** The lean-to at the back, on the yard. */
function leanTo(b: ModelBuilder, glass: PaneBuilder) {
  const [w, e, n] = [WEST - 0.02, -2.67, -5.55];
  const [high, low] = [3.3, 3.12];

  roof(
    b,
    [
      at(w - 0.12, n - 0.12, low),
      at(e + 0.12, n - 0.12, low),
      at(e + 0.12, REAR, high),
      at(w - 0.12, REAR, high),
    ],
    SHEET
  );

  const yard = ruled(b, on(e, REAR), on(e, n));
  const back = ruled(b, on(e, n), on(w, n));
  const bank = ruled(b, on(w, n), on(w, REAR));

  boarded(yard, [-REAR, -n], [LOW, low], BOARDS);
  boarded(back, [-e, -w], [LOW, low], BOARDS);
  boarded(bank, [n, REAR], [LOW, low], BOARDS);

  planks(yard, [3.12, 3.92], [0.95, 2.92], 0x707070);
  sash(yard, glass, { u: [4.3, 5.1], y: [2.45, 2.88] }, { ...FRAME, up: 1 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  house(b, glass);
  verandah(b);
  leanTo(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const ritaAngusCottage: Civic = {
  id: "ritaAngusCottage",
  name: "Rita Angus Cottage",
  osm: 1236194404,
  site: [1748348.4, 5428846.1, 29.6],
  instead: "building",
  create,
};
