import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { barges, boards, gableWall, light, ruled, strip } from "./chapelParts";
import type { Elevation, Span } from "./elevation";
import type { Place } from "./plan";
import { boarded, chimney, panelled, roof, sash } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Randell Cottage at 14 St Mary Street, 1867, which has writers to stay: white
// boards and red iron, with a finial on the gable by its gate and two more
// gables in a row at the back.
//
// All of it is modelled, as the council's block has its roofs in tatters. Its
// plan and its heights are off that block of 2022. The gable, the door beside
// it and the shingled hood are off photos on Heritage New Zealand's list by
// Tatum Hoskin (2020), and the back's windows off the council's aerial ones.
//
// Guessed: the side to the north-west, which trees hide, so it's blank.

const WALL = 0xb0b0b0;
const JOINT = 0x808080;
const TRIM = 0xcccccc;
const IRON = 0x646464;
const RIB = 0x545454;
const SASH = 0x4c4c4c;
const DOOR = 0x505050;
const PANEL = 0x5c5c5c;
const BRICK = 0x646464;
const SHINGLE = 0x5c5c5c;
const STEP = 0x8c8c8c;

const BOARDS = { wall: WALL, joint: JOINT, trim: TRIM, every: 0.17 };
const FRAME = { trim: TRIM, bars: SASH, glow: 0x74 };

const SHEET = { paint: IRON, line: RIB, ribs: 0.24, under: 0xa0a0a0 };

/** `over` to the north-east, and `out` to the south-east, to the garden. */
const on = (over: number, out: number): Place => [
  over * 0.6841 + out * 0.7294,
  -over * 0.7294 + out * 0.6841,
];

const at = (over: number, out: number, y: number): Vec => {
  const [x, z] = on(over, out);

  return [x, y, z];
};

const LOW = -1.4;
const EAVE = 3.08;

/** The range along the street, and the two behind it with their gables. */
const STREET = -5.62;
const INNER = -1.43;
const BACK = 6.05;
const GATE = 4.52;
const REAR = -2.23;

const RANGES = [
  { from: -2.13, far: -4.36, near: -0.73, top: 4.36 },
  { from: INNER, far: -0.73, near: 2.55, top: 4.24 },
];

/** The end wall of a range under its gable. */
function gabled(
  e: Elevation,
  [l, r]: Span,
  { top, eave, out }: { top: number; eave: number; out: number }
) {
  const middle = (l + r) / 2;
  const half = (r - l) / 2;
  const pitch = (top - eave) / (half + 0.16);
  const gable = { middle, top: top - 0.03, pitch, reach: half + 0.16, out };

  e.b.use(WALL);
  gableWall(e, gable, [l, r], LOW, 0);
  boards(
    e,
    [-0.7, top - 0.2],
    (y) => {
      const wide = Math.min(half, (top - y) / pitch - 0.05);

      return [middle - wide, middle + wide];
    },
    { paint: JOINT, every: 0.17 }
  );
  e.b.use(TRIM);

  for (const u of [l, r - 0.12])
    e.block([u, u + 0.12], [LOW, eave - 0.06], 0.04, 0, "upright");

  barges(e, gable, { wide: 0.16, paint: TRIM, edge: IRON });

  return middle;
}

function house(b: ModelBuilder, glass: PaneBuilder) {
  const spine = (STREET + INNER) / 2;
  const top = 4.38;

  // The street's range, end to end.
  for (const way of [-1, 1])
    roof(
      b,
      [
        at(spine + way * 2.26, REAR - 0.15, EAVE),
        at(spine + way * 2.26, GATE + 0.18, EAVE),
        at(spine, GATE + 0.18, top),
        at(spine, REAR - 0.15, top),
      ],
      SHEET
    );

  const gate = ruled(b, on(STREET, GATE), on(INNER, GATE));
  const street = ruled(b, on(STREET, REAR), on(STREET, GATE));
  const door = ruled(b, on(INNER, GATE), on(INNER, RANGES[1].near));
  const end = ruled(b, on(INNER, REAR), on(STREET, REAR));

  gabled(gate, [STREET, INNER], { top, eave: EAVE, out: 0.18 });
  gabled(end, [-INNER, -STREET], { top, eave: EAVE, out: 0.15 });
  boarded(street, [REAR, GATE], [LOW, EAVE + 0.05], BOARDS);
  boarded(door, [-GATE, -2.55], [LOW, EAVE + 0.05], BOARDS);

  b.use(TRIM);
  street.block(
    [REAR - 0.1, GATE + 0.15],
    [EAVE - 0.14, EAVE - 0.03],
    0.26,
    0.12
  );
  door.block([-GATE - 0.15, -2.6], [EAVE - 0.14, EAVE - 0.03], 0.26, 0.12);
  street.block([GATE - 0.3, GATE - 0.23], [-0.6, EAVE - 0.1], 0.1, 0.02);

  sash(gate, glass, { u: [-3.64, -2.84], y: [1.02, 2.56] }, FRAME);
  sash(street, glass, { u: [2.5, 3.4], y: [1.02, 2.56] }, FRAME);

  // The door by the corner has glass in its upper half.
  panelled(door, [-3.6, -2.75], [0.18, 2.42], {
    door: DOOR,
    panel: PANEL,
    trim: TRIM,
  });
  light(
    door,
    glass,
    { u: [-3.48, -2.87], y: [1.3, 2.28] },
    { v: 0.06, glow: 0x70, across: 2, rise: 0.4 }
  );
  b.use(STEP);
  door.block([-3.75, -2.6], [LOW, 0.12], 0.5, 0);

  // A finial, up from the point of the gable and down behind it.
  b.use(TRIM);
  gate.block(
    [spine - 0.035, spine + 0.035],
    [top - 0.32, top + 0.38],
    0.28,
    0.21
  );
  gate.block(
    [spine - 0.055, spine + 0.055],
    [top + 0.08, top + 0.13],
    0.3,
    0.19
  );
  const tip = gate.at([spine, top + 0.56, 0.245]);

  const foot = [
    [-0.035, 0.21],
    [0.035, 0.21],
    [0.035, 0.28],
    [-0.035, 0.28],
  ].map(([u, v]) => gate.at([spine + u, top + 0.38, v]));

  foot.forEach((p, i) => {
    b.triangle(gate.at([spine, top, 0.245]), p, foot[(i + 1) % 4], tip);
  });

  // The two behind it, with a valley between them.
  for (const { from, far, near, top: high } of RANGES) {
    const middle = (far + near) / 2;
    const start = from === INNER ? spine : from - 0.15;

    for (const [edge, y] of [
      [far - (far < -4 ? 0.18 : 0), far < -4 ? EAVE : EAVE + 0.12],
      [near + (near > 0 ? 0.18 : 0), near > 0 ? EAVE : EAVE + 0.12],
    ])
      roof(
        b,
        [
          at(start, edge, y),
          at(BACK + 0.6, edge, y),
          at(BACK + 0.6, middle, high),
          at(start, middle, high),
        ],
        SHEET
      );

    const back = ruled(b, on(BACK, near), on(BACK, far));
    const u = gabled(back, [-near, -far], { top: high, eave: EAVE, out: 0.58 });
    sash(back, glass, { u: [u - 0.43, u + 0.43], y: [1.32, 2.66] }, FRAME);
  }

  // Where the further one sticks out past the street's.
  const nook = ruled(
    b,
    on(RANGES[0].from, RANGES[0].far),
    on(RANGES[0].from, REAR)
  );

  gabled(nook, [RANGES[0].far, RANGES[0].near], {
    top: 4.36,
    eave: EAVE,
    out: 0.13,
  });

  const garden = ruled(b, on(INNER, 2.55), on(BACK, 2.55));
  const north = ruled(b, on(BACK, -4.36), on(-2.13, -4.36));
  boarded(garden, [INNER, BACK], [LOW, EAVE + 0.05], BOARDS);
  boarded(north, [-BACK, 2.13], [LOW, EAVE + 0.05], BOARDS);
  b.use(TRIM);
  garden.block(
    [INNER + 0.2, BACK + 0.5],
    [EAVE - 0.14, EAVE - 0.03],
    0.28,
    0.14
  );
  north.block([-BACK - 0.5, 2.2], [EAVE - 0.14, EAVE - 0.03], 0.28, 0.14);

  sash(garden, glass, { u: [-0.35, 0.85], y: [0.88, 2.52] }, FRAME);
  hood(garden);

  chimney(b, (p, q) => on(-1.82 + p * 0.34, 0.42 + q * 0.28), [3.3, 5.15], {
    brick: BRICK,
    pot: 0x5c5c5c,
  });
}

/** The other door, under shingles on two brackets. */
function hood(e: Elevation) {
  const { b } = e;
  const [l, r] = [2.75, 3.65];

  panelled(e, [l, r], [0.14, 2.3], { door: DOOR, panel: PANEL, trim: TRIM });
  b.use(STEP);
  e.block([l - 0.2, r + 0.2], [LOW, 0.08], 0.45, 0);

  roof(
    b,
    [
      e.at([l - 0.45, 2.46, 0.85]),
      e.at([r + 0.45, 2.46, 0.85]),
      e.at([r + 0.45, 2.86, 0]),
      e.at([l - 0.45, 2.86, 0]),
    ],
    { paint: SHINGLE, line: 0x484848, courses: 0.17, thick: 0.07 }
  );
  b.use(TRIM);

  for (const u of [l - 0.3, r + 0.3]) {
    e.block([u - 0.04, u + 0.04], [1.6, 2.5], 0.08, 0);
    e.block([u - 0.03, u + 0.03], [2.34, 2.42], 0.75, 0);

    const [p, q] = [
      [1.75, 0.06],
      [2.36, 0.66],
    ];

    for (const side of [-0.025, 0.025])
      e.face(
        [
          [u + side, p[0], p[1]],
          [u + side, q[0], q[1]],
          [u + side, q[0], q[1] - 0.1],
          [u + side, p[0] + 0.1, p[1]],
        ],
        [Math.sign(side), 0, 0]
      );

    e.face(
      [
        [u - 0.025, p[0], p[1]],
        [u + 0.025, p[0], p[1]],
        [u + 0.025, q[0], q[1]],
        [u - 0.025, q[0], q[1]],
      ],
      [0, -1, 1]
    );
  }

  b.use(JOINT);
  strip(e, [l - 0.12, r + 0.12], [0.08, 0.14], 0.09);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  house(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const randellCottage: Civic = {
  id: "randellCottage",
  name: "Randell Cottage",
  osm: 1236186594,
  site: [1748101, 5428810.6, 53],
  instead: "building",
  create,
};
