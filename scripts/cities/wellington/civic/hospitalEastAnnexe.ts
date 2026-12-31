import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import {
  box,
  type Corner,
  type Frame,
  jointed,
  lightsIn,
  panel,
  ribs,
  slope,
} from "./hospitalGrounds";
import { bar } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// A single-storey annexe on the slope between Mein Street and the hospital:
// three pale prefabs under low iron gables, set in an L, with see-through
// roofing over the passage between them and over the porch by the car park.
//
// Neither the hospital's own map (December 2023) nor OpenStreetMap says what
// it's called, so its name here only says where it is. The plan and roofs are
// off the council's 2022 blocks and its aerial photo of 2025; the walls, windows
// and concrete base are off its aerial photos of 2022, taken from four sides.
//
// Guessed: the doors on to the terrace, which are in shadow in those photos,
// and the windows behind the trees along the north side.

/** `u` is uphill to the north, `v` along the long block to the east. */
const ax = axes(15);

const BOARDS = 0x9a9a9a;
const JOINT = 0x7c7c7c;
const TRIM = 0xb4b4b4;
const ROOF = 0x9c9c9c;
const RIB = 0x8c8c8c;
const CLEAR = 0xc4c4c4;
const BASE = 0x5e5e5e;
const DOOR = 0x565656;

const FOOT = -8;

/** One of the prefabs: its walls, and its ridge between them. */
interface Prefab {
  along: Span;
  across: Span;
  ridge: number;
  /** Heights of the eaves on either side, and of the ridge. */
  eaves: Span;
  top: number;
  /** Where a place along the ridge and across it is on the plan. */
  put: (along: number, across: number) => Place;
}

const NORTH: Prefab = {
  along: [-15.6, 15.9],
  across: [5.5, 14.6],
  ridge: 10,
  eaves: [3.25, 3.2],
  top: 4.15,
  put: (along, across) => ax.place(across, along),
};

const WEST: Prefab = {
  along: [-16.9, 2.6],
  across: [-4.1, 3.3],
  ridge: -0.4,
  eaves: [3.2, 3.2],
  top: 4,
  put: (along, across) => ax.place(across, along),
};

const SOUTH: Prefab = {
  along: [-16.2, 3.2],
  across: [3.5, 12.9],
  ridge: 8.4,
  eaves: [3.1, 3.05],
  top: 4.05,
  put: ax.place,
};

const window: Frame = {
  paint: TRIM,
  wide: 0.06,
  lit: 0.4,
};

/** A prefab's two slopes, its ridge and the ends under them. */
function roof(
  b: ModelBuilder,
  { along: [from, to], across, ridge, eaves, top, put }: Prefab
) {
  const [start, end] = [from - 0.2, to + 0.2];

  const at = (along: number, over: number, y: number): Corner => [
    ...put(along, over),
    y,
  ];

  for (const i of [0, 1] as const) {
    const out = across[i] + (i ? 0.25 : -0.25);

    const face = [
      at(start, ridge, top),
      at(end, ridge, top),
      at(end, out, eaves[i]),
      at(start, out, eaves[i]),
    ];

    b.use(ROOF);
    slope(b, face);
    ribs(b, face, 0.9, RIB);
    b.use(JOINT);
    slope(b, face, { up: false, lift: -0.12 });

    // The gutter, and the barge boards up the two ends.
    b.use(TRIM);
    const [l, r] = [put(start, out), put(end, out)];
    const [x, z] = put((start + end) / 2, ridge);

    b.quad(
      [x, eaves[i], z],
      [l[0], eaves[i] - 0.16, l[1]],
      [r[0], eaves[i] - 0.16, r[1]],
      [r[0], eaves[i] + 0.02, r[1]],
      [l[0], eaves[i] + 0.02, l[1]]
    );

    for (const t of [start, end]) {
      const [p, q] = [put(t, ridge), put(t, out)];

      b.quad(
        [x, top, z],
        [p[0], top - 0.18, p[1]],
        [q[0], eaves[i] - 0.18, q[1]],
        [q[0], eaves[i] + 0.02, q[1]],
        [p[0], top + 0.02, p[1]]
      );
    }
  }

  const cap = (over: number, y: number) =>
    [at(start, over, y), at(end, over, y)] as const;

  const [[p, q], [r, s], [t, w]] = [
    cap(ridge - 0.16, top),
    cap(ridge, top + 0.05),
    cap(ridge + 0.16, top),
  ];

  b.use(RIB);
  slope(b, [p, q, s, r]);
  slope(b, [r, s, w, t]);
}

/** A wall of boards on a concrete base, with a joint every sheet. */
function boarded(wall: Elevation, top: number, foot: number) {
  panel(wall, [0, wall.length], [foot, top], BOARDS);
  jointed(wall, [0, wall.length], [foot, top], {
    paint: JOINT,
    across: 2.4,
    up: 9,
  });

  if (foot > FOOT)
    box(wall, [-0.05, wall.length + 0.05], [FOOT, foot], [-0.3, 0.05], BASE);
}

/** The triangle under a gable, over a wall `half` along to its ridge. */
function peak(wall: Elevation, low: number, half: number, top: number) {
  wall.b.use(BOARDS);
  wall.face(
    [
      [0, low, 0],
      [wall.length, low, 0],
      [half, top, 0],
    ],
    [0, 0, 1]
  );
}

/** A run of windows, all of one width. */
function run(
  wall: Elevation,
  glass: PaneBuilder,
  starts: readonly number[],
  wide: number,
  y: Span,
  frame: Partial<Frame> = {}
) {
  for (const l of starts)
    lightsIn(wall, glass, [l, l + wide], y, { ...window, ...frame });
}

/** A door in a pale frame. */
function door(wall: Elevation, l: number, foot: number) {
  panel(wall, [l - 0.08, l + 0.98], [foot, foot + 2.18], TRIM, 0.03);
  panel(wall, [l, l + 0.9], [foot, foot + 2.1], DOOR, 0.05);
}

export const hospitalEastAnnexe: Civic = {
  id: "hospital-east-annexe",
  name: "Hospital annexe, off Mein Street",
  osm: 561924096,
  site: [1749198.1, 5425357.9, 43.3],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const prefab of [NORTH, WEST, SOUTH]) roof(b, prefab);

    // The clear roofing over the passage and the porch, each a little lower.
    for (const corners of [
      [
        [...ax.place(5.4, -17.3), 3.22],
        [...ax.place(5.4, 15.8), 3.22],
        [...ax.place(3.1, 15.8), 3.1],
        [...ax.place(3.1, -17.3), 3.1],
      ],
      [
        [...ax.place(3, 13), 3.02],
        [...ax.place(-9.3, 13), 3.02],
        [...ax.place(-9.3, 14.9), 2.82],
        [...ax.place(3, 14.9), 2.82],
      ],
    ] satisfies Corner[][]) {
      b.use(CLEAR, 0x1c1c1c);
      slope(b, corners);
      ribs(b, corners, 1.05, 0xa4a4a4);
      b.use(JOINT);
      slope(b, corners, { up: false, lift: -0.08 });
    }

    // The long block's side to the trees, and its two ends.
    const north = ax.side(b, [14.6, 15.9], [14.6, -15.6]);
    boarded(north, 3.2, -0.4);
    run(north, glass, [4.75, 7.15, 9.55, 11.95, 14.35], 2.1, [1.7, 2.5], {
      across: 2,
    });
    run(north, glass, [19.15, 21.55, 26.35], 2.1, [1.7, 2.5], { across: 2 });

    const car = ax.side(b, [5.5, 15.9], [14.6, 15.9]);
    boarded(car, 3.2, 0.2);
    peak(car, 3.2, 4.5, 4.12);
    run(car, glass, [2.9], 1.7, [1.6, 2.4], { across: 2 });

    const hill = ax.side(b, [14.6, -15.6], [5.5, -15.6]);
    boarded(hill, 3.2, 0.6);
    peak(hill, 3.2, 4.6, 4.12);

    // The passage between the blocks, with a window at one end and a way in at
    // the other.
    const passage = ax.side(b, [5.5, -17.2], [3.3, -17.2]);
    boarded(passage, 3.15, 0.6);
    run(passage, glass, [0.3], 1.6, [1.6, 2.8], { across: 2 });

    const corner = ax.side(b, [5.5, -15.6], [5.5, -17.2]);
    boarded(corner, 3.2, 0.6);

    const entry = ax.side(b, [2.9, 15.6], [5.5, 15.6]);
    boarded(entry, 3.1, 0.2);
    run(entry, glass, [0.35], 0.7, [1, 2.4]);
    door(entry, 1.4, 0.45);

    // The west block, high over the car park on its base.
    const end = ax.side(b, [3.3, -16.9], [-4.1, -16.9]);
    boarded(end, 3.2, 0.7);
    peak(end, 3.2, 3.7, 3.96);

    const park = ax.side(b, [-4.1, -16.9], [-4.1, 2.6]);
    boarded(park, 3.2, 0.4);
    run(park, glass, [0.4, 1.5, 2.6], 0.9, [1.7, 2.75], { bars: [0.55] });
    run(park, glass, [5.2, 7.6, 10, 12.4], 2, [1.7, 2.7], { across: 2 });
    door(park, 17.1, 0.2);

    const gap = ax.side(b, [-4.1, 2.6], [3.1, 2.6]);
    boarded(gap, 3.2, -0.3);

    // The south wing, with its doors to the terrace and its porch.
    const terrace = ax.side(b, [3.1, 3.5], [-16.2, 3.5]);
    boarded(terrace, 3.1, 0);

    for (const l of [9.75, 12.15, 14.55])
      lightsIn(terrace, glass, [l, l + 1.9], [0.3, 2.35], {
        ...window,
        across: 2,
        lit: 0.5,
      });

    const lawn = ax.side(b, [-16.2, 3.5], [-16.2, 12.9]);
    boarded(lawn, 3.1, 0);
    peak(lawn, 3.1, 4.9, 4.02);
    run(lawn, glass, [1.5, 5.9], 2, [1.2, 2.4], { across: 2 });

    const bare = ax.side(b, [-16.2, 12.9], [-9.3, 12.9]);
    boarded(bare, 3.05, 0.2);
    run(bare, glass, [0.6, 1.8, 3.8], 0.95, [1.75, 2.5]);

    const side = ax.side(b, [-9.3, 12.9], [-9.3, 14.7]);
    boarded(side, 2.85, 0.2);
    door(side, 0.45, 0.3);

    const porch = ax.side(b, [-9.3, 14.7], [2.9, 14.7]);
    boarded(porch, 2.85, 0.2);
    run(porch, glass, [0.2, 2.6, 5, 7.4, 9.8], 2.2, [1.15, 1.95], {
      across: 2,
      lit: 0.5,
    });
    b.use(TRIM);
    bar(porch, [-0.1, porch.length + 0.1], [2.66, 2.84], 0.22);

    // Two small wooden landings, level with the car park.
    for (const l of [2.6, 8.7]) {
      box(porch, [l, l + 1.5], [-0.6, 0.72], [0.02, 2], 0x747474);
      b.use(0x565656);

      for (const v of [0.5, 1, 1.5])
        b.quad(
          porch.at([l + 0.75, 0, v]),
          porch.at([l, 0.735, v]),
          porch.at([l + 1.5, 0.735, v]),
          porch.at([l + 1.5, 0.735, v + 0.06]),
          porch.at([l, 0.735, v + 0.06])
        );
    }

    // A vent on the ridge of the long block, white in the photo from above.
    b.use(TRIM);
    ax.block(b, [11.7, 12.6], [-5.6, -4.7], [3.6, 4.15]);

    return { solid: b.build(), glass: glass.build() };
  },
};
