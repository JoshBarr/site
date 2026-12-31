import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { Elevation, type Span } from "./elevation";
import {
  BASE,
  battened,
  boarded,
  canopy,
  clad,
  crease,
  door,
  galleries,
  lid,
  lit,
  NAVY,
  panels,
  pipes,
  RED,
  stack,
  struts,
  WHITE,
} from "./kaingaRuaParts";
import { bar, ends, patch } from "./officeFronts";
import type { Civic } from "./types";

// The hall of Kāinga Rua that stands on Taranaki Street, by the corner of the
// old museum's drive. The street front's from Alixun's street photos (April
// 2025, on Panoramax), and the other sides, the court and the roofs from the
// council's own photos from the air (2022) and its aerial of 2025. Guessed:
// the rooms' doors along the galleries, the windows behind the tree on the
// north side, and how deep the open carport under the south corner goes. The
// board on the street front is left blank.

const { at, place } = axes(24.33);

/** Which way a wall faces, and what's 0 on its ruler, as in the photos. */
type Facing = "street" | "drive" | "yard" | "carpark";

/** A wall `off` m from the middle, measured along as its photo is. */
function facing(b: ModelBuilder, way: Facing, off: number) {
  // Along the building, `u` runs north-east up the street and `v` east.
  const ruler = (t: number) =>
    ({
      street: place(28.43 - t, off),
      yard: place(t - 17.02, off),
      drive: place(off, 16.05 - t),
      carpark: place(off, t - 14.3),
    })[way];

  return new Elevation(b, ruler(0), ruler(50));
}

const UPPER: Span = [6.45, 7.6];
const MIDDLE: Span = [3.8, 4.95];

function roofs(b: ModelBuilder) {
  const roof = (...corners: Vec[]) =>
    lid(
      b,
      corners.map(([u, v, y]) => at(u, v, y))
    );

  // The corner by the drive, with a valley between its two slopes.
  roof(
    [28.43, -14.35, 6.85],
    [18.25, -14.35, 6.85],
    [18.25, -5.6, 6.4],
    [19.75, -5.6, 6.35]
  );

  roof(
    [28.43, -14.35, 6.85],
    [19.75, -5.6, 6.35],
    [19.75, 3.1, 6.35],
    [28.43, 3.1, 6.85]
  );

  // The high ones: by the drive, along the car park, and at the south end.
  roof(
    [27.27, 3.0, 8.6],
    [19.7, 3.0, 8.2],
    [19.7, 7.3, 8.2],
    [27.27, 14.8, 8.6]
  );

  roof(
    [27.27, 14.8, 8.6],
    [19.7, 7.3, 8.2],
    [-9.4, 7.2, 8.1],
    [-8.1, 14.8, 8.58]
  );

  roof(
    [-9.4, 7.2, 8.1],
    [-8.1, 14.75, 8.58],
    [-8.1, 16.6, 8.7],
    [-17.15, 16.6, 8.7]
  );

  roof(
    [-9.4, 7.2, 8.1],
    [-17.15, 16.6, 8.7],
    [-17.35, 13.5, 8.6],
    [-17.35, -8.75, 8.42],
    [-9.4, -8.75, 8]
  );

  // The street's: two low flat ones, and the higher one between them.
  roof(
    [14.7, -13.35, 5.6],
    [9.65, -13.35, 5.6],
    [9.65, -5.8, 5.75],
    [14.7, -5.8, 5.75]
  );

  roof(
    [-2.3, -13.95, 5.6],
    [-9.75, -13.95, 5.6],
    [-9.75, -5.8, 5.75],
    [-2.3, -5.8, 5.75]
  );

  roof(
    [9.65, -12.9, 6.95],
    [-2.5, -12.9, 6.95],
    [-2.5, -5.7, 6.5],
    [9.65, -5.7, 6.5]
  );

  roof(
    [14.6, -5.85, 6.5],
    [-9.4, -5.85, 6.5],
    [-9.4, -4.2, 6.45],
    [14.6, -4.2, 6.45]
  );

  // Over the way in, between the corner and the street's low ones.
  roof(
    [18.4, -11.7, 6.95],
    [14.5, -11.7, 6.95],
    [14.5, -5.6, 6.75],
    [18.4, -5.6, 6.75]
  );

  // The lean-to under the higher one's windows.
  roof(
    [9.65, -13.4, 4.65],
    [-2.3, -13.4, 4.65],
    [-2.3, -11.4, 5.4],
    [9.65, -11.4, 5.4]
  );

  crease(b, at(28.3, -14.2, 6.84), at(19.75, -5.6, 6.35));
  crease(b, at(27.2, 14.7, 8.6), at(19.7, 7.3, 8.2));
  crease(b, at(-17, 16.45, 8.7), at(-9.4, 7.2, 8.1));

  b.use(0x8a8a8a);

  for (const [u, v, y] of [
    [23.4, 6.4, 8.35],
    [-8.9, 11.6, 8.35],
    [-13.6, 12.2, 8.4],
    [10.8, 11, 8.35],
    [22.4, -10.6, 6.6],
  ])
    b.cylinder(at(u, v, y), at(u, v, y + 0.6), 0.09);
}

/** Dark boards on the corner by the drive, and the white bay that hangs on it. */
function corner(b: ModelBuilder) {
  const street = facing(b, "street", -13.2);
  const drive = facing(b, "drive", 27.55);
  const back = facing(b, "carpark", 18.6);
  const battens = [0.15, 1.45, 2.75, 4.05, 5.35];

  battened(street, [0.88, 9.83], [0.1, 6.6], battens);
  battened(drive, [13.05, 29.25], [0.1, 6.6], battens);
  battened(back, [1.1, 2.75], [0.1, 6.6], battens);
  b.use(BASE);
  patch(street, [0.88, 9.83], [-2.6, 0.1], 0.02);
  patch(drive, [13.05, 29.25], [-2.6, 0.1], 0.02);
  patch(back, [1.1, 2.75], [-2.6, 0.1], 0.02);

  // The bay is a box of white boards, with eight windows.
  const bay: Span = [5.1, 9.45];
  const face = facing(b, "street", -13.75);
  boarded(face, bay, [0.25, 6.05], 0xc0c0c0, 0x9c9c9c, 0.2);
  b.use(0xaeaeae);
  ends(street, bay, [0.25, 6.05], 0.55);

  for (const [y, side] of [
    [0.25, -1],
    [6.05, 1],
  ])
    street.face(
      [
        [bay[0], y, 0],
        [bay[1], y, 0],
        [bay[1], y, 0.55],
        [bay[0], y, 0.55],
      ],
      [0, side, 0]
    );

  stack(
    face,
    [
      [5.35, 6.15],
      [6.33, 7.13],
      [7.42, 8.22],
      [8.4, 9.2],
    ],
    [
      [1.55, 2.85],
      [4.2, 5.45],
    ],
    { edge: 0.05 }
  );

  stack(
    street,
    [[3.35, 4.25]],
    [
      [2.8, 3.15],
      [5.3, 5.65],
    ]
  );

  struts(street, [1.1, 2.7, 4.3, 5.9, 7.5, 9.1], [5.75, 6.55], 1.05);
  struts(drive, [14, 17, 20, 23, 26, 28.9], [5.85, 6.55], 0.8);

  stack(
    drive,
    [
      [14.97, 15.63],
      [16.3, 17],
      [22.3, 23],
      [23.65, 24.3],
    ],
    [
      [2.0, 2.75],
      [4.65, 5.4],
    ]
  );
}

/** The steps to the door between the corner and the blue boards. */
function steps(b: ModelBuilder) {
  const wall = facing(b, "street", -11.6);
  const span: Span = [9.8, 14];
  clad(wall, span, [-1.8, 7.05], WHITE);

  const south = facing(b, "carpark", 14.55);
  clad(south, [2.7, 8.6], [5.4, 7.05], WHITE);

  b.use(0x9e9e9e);
  bar(wall, span, [7.0, 7.15], 0.06, -0.3);
  bar(south, [2.7, 8.6], [7.0, 7.15], 0.06, -0.3);

  // Dark glass each side of the door, at the top of the steps.
  lit(wall, [10.3, 12.2], [2.75, 5.1], { panes: 2, bars: [3.95] });
  lit(wall, [10.3, 12.2], [0.4, 2.45], { panes: 2 });
  door(wall, [12.6, 13.6], [0.2, 2.35]);

  // The hall's name, on the white wall over the door.
  b.use(0x5e5e5e);
  wall.letters("KAINGA", [11.95, 6.2, 0.03], 0.55, { flat: true, depth: 0.03 });
  wall.letters("RUA", [12.1, 5.4, 0.03], 0.55, { flat: true, depth: 0.03 });
  patch(wall, [11.02, 11.26], [6.8, 6.86], 0.05);

  const front = facing(b, "street", -12.95);

  for (let i = 0; i < 9; i++) {
    const [u, top] = [10.4 + i * 0.27, -1.2 + i * 0.17];
    b.use(0x8c8c8c);
    front.block([u, u + 0.27], [-2, top + 0.17], 0, -1.32);
  }

  b.use(0x8c8c8c);
  front.block([12.83, 14], [-2, 0.33], 0, -1.32);
  b.use(0xc0c0c0);

  for (let i = 0; i <= 8; i++) {
    const [u, y] = [10.5 + i * 0.42, Math.min(-1.0 + i * 0.265, 0.33)];
    front.block([u, u + 0.05], [y, y + 0.95], -0.03, -0.08, "upright");
  }

  front.band(
    [
      [10.45, 0],
      [12.9, 1.3],
      [14, 1.3],
    ],
    0.07,
    -0.02,
    -0.09
  );
}

/** The street front's long low part, in weatherboards with a grey foot. */
function street(b: ModelBuilder) {
  const boards = 0x424242;
  const front = facing(b, "street", -12.95);
  const upper = facing(b, "street", -11.45);

  // North part.
  boarded(front, [13.98, 18.75], [-0.25, 5.4], NAVY, boards);
  boarded(facing(b, "drive", 14.45), [27.6, 29], [-0.25, 5.4], NAVY, boards);
  boarded(facing(b, "carpark", 9.75), [1.35, 3], [4.3, 5.4], NAVY, boards);

  // The middle, under the lean-to, with the common rooms' tall windows.
  boarded(front, [18.75, 30.75], [-0.25, 4.5], NAVY, boards);
  b.use(BASE);
  patch(front, [13.98, 30.75], [-2.4, -0.25], 0.03);
  patch(facing(b, "drive", 14.45), [27.6, 29], [-2.4, -0.25], 0.03);

  for (const row of [
    [1.35, 2.4],
    [4.4, 4.95],
  ] as const)
    stack(
      front,
      [
        [14.45, 15.6],
        [15.8, 16.95],
        [17.15, 18.3],
      ],
      [row]
    );

  for (let i = 0; i < 4; i++) {
    const l = 19.45 + i * 1.28;
    lit(front, [l, l + 1.08], [1.2, 3.1], { bars: [2.1] });
  }

  lit(front, [27.95, 28.95], [1.35, 2.4]);
  lit(front, [29.1, 30.1], [1.35, 2.4]);

  // Behind the low roofs, up to the one over the galleries.
  const over = facing(b, "street", -5.9);
  clad(over, [13.8, 18.8], [5.5, 6.4], WHITE);
  clad(over, [30.7, 37.85], [5.5, 6.4], WHITE);

  // A blank board where the hall's sign is.
  b.use(0x565656);
  front.block([19.45, 24.4], [3.35, 4.05], 0.08);
  pipes(front, [18.75, 19.05, 28.95], [-1.4, 4.5], 0x3e3e3e);

  // The storey over it stands back, in white, with its eaves on struts.
  boarded(upper, [18.75, 30.8], [5.2, 6.7], 0xb0b0b0, 0x949494, 0.3);
  boarded(
    facing(b, "drive", 9.5),
    [21.7, 27.5],
    [5.4, 6.7],
    0xb0b0b0,
    0x949494
  );
  boarded(
    facing(b, "carpark", -2.3),
    [2.8, 8.5],
    [5.4, 6.7],
    0xb0b0b0,
    0x949494
  );

  stack(
    upper,
    [
      [19.2, 21, 2],
      [23, 24.8, 2],
      [25.7, 27.5, 2],
      [28.5, 30.3, 2],
    ],
    [[5.5, 6.4]]
  );

  struts(upper, [19, 21.9, 25.2, 28, 30.5], [5.75, 6.7], 1.35);

  // The south part's upper floor hangs out over a door and a window.
  const south = facing(b, "street", -13.55);
  const end = facing(b, "carpark", -9.4);
  boarded(south, [30.9, 37.83], [2.55, 5.4], NAVY, boards);
  boarded(end, [0.75, 5.6], [2.55, 5.4], NAVY, boards);
  boarded(facing(b, "drive", -2.47), [28.9, 29.6], [2.55, 5.4], NAVY, boards);
  lit(south, [31.2, 34.6], [4.0, 4.85], { panes: 3 });
  lit(south, [35.8, 37.4], [3.85, 4.85], { panes: 2 });
  lit(end, [1.5, 3.35], [4, 4.75], { panes: 2 });
  b.use(0x747474);
  bar(south, [30.9, 37.83], [2.53, 2.57], 0, -1.4);

  const under = facing(b, "street", -12.3);
  clad(under, [30.75, 37.7], [-2, 2.55], 0x6a6a6a);
  lit(under, [31.4, 33.8], [0.1, 2.1], { panes: 3 });
  door(under, [34.6, 35.6], [-0.9, 1.4]);
  clad(facing(b, "carpark", -9.25), [2, 5.6], [-1.6, 2.55], WHITE);
  door(facing(b, "carpark", -9.25), [3.6, 4.8], [-0.6, 1.7]);
}

/** Dark boards towards the drive, and round to the car park. */
function drive(b: ModelBuilder) {
  const wall = facing(b, "drive", 26.95);
  const heights = [0.35, 1.6, 2.8, 4, 5.1, 6.3, 7.5];
  battened(wall, [1.55, 13.05], [-1.6, 8.35], heights);
  battened(facing(b, "street", 3.1), [1.48, 8.7], [6.2, 8.2], [6.3, 7.5]);
  lit(facing(b, "street", 3.1), [2.7, 4.5], [6.85, 7.55], { panes: 2 });

  stack(
    wall,
    [
      [2.25, 3.25],
      [4.35, 4.72],
      [4.98, 6.88, 2],
    ],
    [
      [1.15, 2.4],
      [3.8, 5.05],
      [6.45, 7.7],
    ]
  );

  stack(
    wall,
    [
      [8.77, 9.47],
      [10.08, 10.77],
    ],
    [
      [1.35, 2.1],
      [4, 4.75],
      [6.65, 7.4],
    ]
  );

  pipes(wall, [12.9], [-0.8, 8.3], 0x8a8a8a);
}

function carpark(b: ModelBuilder) {
  const wall = facing(b, "yard", 14.45);
  const end = facing(b, "yard", 16.3);

  panels(
    wall,
    [8.8, 38],
    [2.75, 8.4],
    [5.45],
    [12.7, 16.6, 20.6, 24, 29, 34.6]
  );
  panels(end, [0.35, 8.75], [2.75, 8.5], [5.45], [3.1, 6]);
  panels(facing(b, "drive", -8.3), [-0.25, 1.65], [2.75, 8.4], [5.45]);
  battened(wall, [38, 43.97], [2.4, 8.35], [3.35, 4.55, 5.8, 7]);
  b.use(BASE);
  patch(wall, [8.8, 43.97], [1, 2.75], 0.04);
  patch(end, [0.35, 8.75], [1, 2.75], 0.04);
  patch(facing(b, "drive", -8.3), [-0.25, 1.65], [1, 2.75], 0.04);

  stack(
    wall,
    [
      [9.85, 10.6],
      [10.75, 11.5],
      [13.95, 14.7],
      [14.86, 15.66],
      [17.6, 18.4],
      [18.5, 19.3],
    ],
    [
      [4, 4.85],
      [6.65, 7.5],
    ]
  );

  stack(
    wall,
    [
      [21.1, 21.55],
      [25.5, 25.92],
      [26.8, 27.25],
      [31.5, 31.92],
      [32.8, 33.25],
    ],
    [
      [4.2, 4.55],
      [6.85, 7.2],
    ],
    { edge: 0.04 }
  );

  stack(
    wall,
    [
      [19.75, 19.9],
      [36.1, 37.75],
    ],
    [
      [4.4, 4.6],
      [7.05, 7.25],
    ],
    { edge: 0.03 }
  );

  stack(
    wall,
    [[38.4, 39.3]],
    [
      [3.2, 4.55],
      [5.85, 7.25],
    ]
  );

  stack(
    wall,
    [[43, 43.6]],
    [
      [3.55, 4.25],
      [6.2, 6.9],
    ]
  );

  stack(
    end,
    [
      [3.85, 4.6],
      [4.95, 5.7],
    ],
    [MIDDLE, UPPER]
  );

  // The way in from the car park, under its canopy.
  door(end, [6.25, 7.05], [2.4, 4.3]);
  canopy(end, [6.1, 8.7], [5.05, 5.25], 1);
  pipes(wall, [12.2, 24.8, 34.4], [2.75, 8.3]);
}

/** Dark boards over white ones, and the south corner that stands on posts. */
function south(b: ModelBuilder) {
  const top = facing(b, "carpark", -17.2);
  const middle = facing(b, "carpark", -16.65);
  const pale = facing(b, "carpark", -16.85);
  const front = facing(b, "street", -8.4);

  battened(top, [9.75, 27.75], [5.2, 8.25], [6.5, 7.8]);
  clad(middle, [9.6, 28], [2.6, 5.25], WHITE);
  b.use(0x747474);
  bar(top, [9.75, 27.75], [5.18, 5.22], 0, -0.6);
  clad(facing(b, "street", -4.55), [45.1, 45.65], [5.2, 8.2], RED);
  clad(facing(b, "yard", 13.45), [-0.2, 0.4], [5.2, 8.3], RED);

  panels(pale, [5.9, 9.75], [2.6, 8.15], [5.3]);
  panels(pale, [27.75, 30.6], [2.6, 8.4], [5.3]);
  panels(front, [37.8, 45.28], [2.6, 7.85, 8.15], [5.3], [41]);

  stack(
    pale,
    [[6.6, 8.4, 2]],
    [
      [4.25, 4.85],
      [6.9, 7.5],
    ]
  );

  stack(
    pale,
    [[29.8, 30.4]],
    [
      [4.3, 4.8],
      [6.95, 7.45],
    ]
  );

  stack(
    front,
    [[42.2, 43.95, 2]],
    [
      [4.25, 5.05],
      [6.9, 7.65],
    ]
  );

  stack(
    front,
    [[38.3, 40.05]],
    [
      [3.3, 3.6],
      [5.45, 5.75],
      [7.45, 7.7],
    ],
    { edge: 0.04 }
  );

  const rooms: readonly (readonly [number, number, number?])[] = [
    [11.75, 12.45],
    [13, 13.7],
    [17.75, 18.45],
    [19, 19.7],
  ];

  const large: readonly (readonly [number, number, number?])[] = [
    [22, 23.85, 2],
    [24.05, 24.4],
    [25.4, 25.75],
    [26, 27.55, 2],
  ];

  stack(top, rooms, [[6.45, 7.2]]);
  stack(top, large, [[6.25, 7.45]]);
  stack(middle, rooms, [[3.85, 4.55]]);
  stack(middle, large, [[3.6, 4.75]]);

  // The ground's open under this end, with posts at its edge, and past that
  // it's a grey wall that the drive climbs along.
  const back = facing(b, "carpark", -12.6);
  clad(back, [5.6, 16.4], [-1.2, 2.6], 0x727272);
  clad(facing(b, "street", 2), [41, 45.1], [-1, 2.6], 0x727272);
  clad(middle, [16.3, 30.6], [-0.6, 2.62], BASE);
  clad(facing(b, "yard", 16.3), [0.35, 0.5], [0.6, 2.8], BASE);

  b.use(0x8e8e8e);
  bar(pale, [5.9, 9.75], [2.58, 2.62], 0, -4.25);
  bar(middle, [9.6, 16.3], [2.58, 2.62], 0, -4.05);
  b.use(0xbcbcbc);

  for (const u of [6.05, 9.75, 13, 16.2])
    pale.block([u - 0.07, u + 0.07], [-0.8, 2.6], -0.1, -0.24, "upright");

  // White walls under the front of it, with the doors to the plant room.
  clad(front, [37.7, 41.6], [-1.2, 2.6], WHITE);
  door(front, [38.6, 39.4], [-0.2, 1.9]);
  door(front, [40.2, 41], [-0.2, 1.9]);
  door(back, [7, 8], [0.1, 2.1]);
  b.use(0x808080, 0xffffff);

  for (const u of [8, 14.5]) patch(back, [u, u + 0.5], [2.3, 2.42], 0.04);
}

/** The court: galleries on every side, and the low common room. */
function court(b: ModelBuilder) {
  galleries(facing(b, "street", 7.55), [8.7, 37.9], {
    floors: [2.85, 5.5],
    ground: 0.1,
    top: 7.95,
  });

  galleries(facing(b, "carpark", 20.05), [8.6, 17.35], {
    floors: [0.55, 3.25],
    ground: -0.4,
    top: 6.15,
  });

  galleries(facing(b, "carpark", 20.05), [17.35, 21.8], {
    floors: [2.85, 5.5],
    ground: 0.1,
    top: 8,
  });

  galleries(facing(b, "drive", -9.75), [8.75, 24.2], {
    floors: [2.85, 5.5],
    ground: 0,
    top: 7.85,
  });

  galleries(facing(b, "yard", -4.45), [7.5, 36.8], {
    floors: [3.55],
    ground: 0.1,
    top: 6.25,
  });

  const room = facing(b, "yard", -0.7);
  const span: Span = [16.6, 26.8];
  clad(room, span, [-0.4, 4.6], WHITE);

  for (const [off, way, ruler] of [
    [9.75, "drive", [16.75, 20.6]],
    [-0.45, "carpark", [9.8, 13.6]],
  ] as const)
    clad(facing(b, way, off), ruler, [-0.4, 4.6], WHITE);

  lid(
    b,
    (
      [
        [9.6, -4.4, 4.62],
        [-0.3, -4.4, 4.62],
        [-0.3, -0.8, 4.55],
        [9.6, -0.8, 4.55],
      ] as const
    ).map(([u, v, y]) => at(u, v, y)),
    0.1
  );

  // Big windows to the court, in many panes.
  lit(room, [17.3, 20.9], [0.7, 2.7], { panes: 4, bars: [1.95] });
  lit(room, [22.4, 26], [0.7, 2.7], { panes: 4, bars: [1.95] });
  canopy(room, span, [3, 3.12], 0.7);
}

function build() {
  const b = new ModelBuilder();
  roofs(b);
  corner(b);
  steps(b);
  street(b);
  drive(b);
  carpark(b);
  south(b);
  court(b);

  return { solid: b.build() };
}

export const kaingaRuaNorth: Civic = {
  id: "kainga-rua-north",
  name: "Kāinga Rua, Taranaki Street",
  osm: -3790428,
  site: [1748659.8, 5426552.6, 18.8],
  instead: "building",
  create: build,
};
