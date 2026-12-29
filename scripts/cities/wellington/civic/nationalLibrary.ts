import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { fill } from "./glass";
import { sign, widthOf } from "./letters";
import { along, flat, type Place, sub, unit, wall } from "./plan";
import { board, type Look, PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";

// The National Library on Molesworth Street: three floors of pale concrete,
// each out past the one below, with windows in deep slots between panels that
// lean out as they rise, over columns and a dark ribbed terrace.
//
// The floors' outlines and heights are the council's 2022 model's. Which slots
// each side has is measured off the council's own photos of all four sides.
// The panels' shape, the windows cut in the corners, the glass box over the
// doors, the marble by them and the sign are off photos on Wikimedia Commons
// (2015 to 2023), and the first floor's north side off one from 2019.
//
// Guessed: how far the panels stand out at their feet, how thick the columns
// are, the north side's first two slots, and where the dark sign on the terrace
// stands. The corners' windows really stand further back.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

/** Where that is, NZTM and above the sea. */
const LIBRARY = [1748938.4, 5429009.3, 15.7] as const;

/**
 * Each floor's foot, and its corners from the north-east, anticlockwise as
 * seen from above: the ground's, three of offices and the parapet.
 */
const FLOORS: readonly { foot: number; corners: readonly Place[] }[] = [
  {
    foot: 2.09,
    corners: [
      [37.4, -26.57],
      [-23.51, -29.71],
      [-26.24, 23.14],
      [34.67, 26.29],
    ],
  },
  {
    foot: 5.32,
    corners: [
      [38.45, -27.51],
      [-24.45, -30.76],
      [-27.28, 24.1],
      [35.62, 27.34],
    ],
  },
  {
    foot: 9.12,
    corners: [
      [39.29, -28.28],
      [-25.22, -31.6],
      [-28.13, 24.85],
      [36.38, 28.18],
    ],
  },
  {
    foot: 13.35,
    corners: [
      [40.2, -29.1],
      [-26.33, -32.64],
      [-29.44, 25.95],
      [37.09, 29.49],
    ],
  },
  {
    foot: 17.16,
    corners: [
      [41.04, -29.85],
      [-27.09, -33.48],
      [-30.28, 26.71],
      [37.84, 30.33],
    ],
  },
];

const PARAPET = 4;
const ROOF = 19.4;

/** From one slot to the next, and how wide a slot is, m. */
const PITCH = 1.803;
const SLOT = 0.8;

/** Every one, or every other one, from the first to the last. */
const run = (first: number, last: number, step = 1) =>
  Array.from(
    { length: Math.floor((last - first) / step) + 1 },
    (_, i) => first + i * step
  );

interface Side {
  /** From the parapet's left end to the left of slot 0, m. */
  start: number;
  /** The slots at the ends are the corners' windows: this is the last one. */
  last: number;
  /** Those that each floor of offices has, from the lowest. */
  slots: readonly (readonly number[])[];
}

/** North, west, south and east. */
const WEST = 1;

const SIDES: readonly Side[] = [
  {
    start: 3.05,
    last: 34,
    slots: [[...run(2, 10, 2), ...run(11, 33)], run(2, 32, 2), run(2, 32, 2)],
  },
  {
    start: 3.31,
    last: 30,
    slots: [
      [...run(1, 18), ...run(25, 29)],
      [...run(2, 10, 2), ...run(11, 29)],
      [...run(2, 10, 2), ...run(12, 29)],
    ],
  },
  {
    start: 3.05,
    last: 34,
    slots: [
      run(1, 33),
      [...run(1, 10), ...run(12, 24, 2), ...run(25, 33)],
      [...run(1, 14), ...run(16, 32, 2)],
    ],
  },
  {
    start: 2.3,
    last: 30,
    slots: [
      [...run(1, 20), ...run(22, 28, 2)],
      [...run(1, 20), ...run(22, 28, 2)],
      run(2, 28, 2),
    ],
  },
];

/** The doors' break in the west side's lowest panels, from the left, m. */
const DOORS = [37.5, 47.35] as const;

// How far things stand out from the council's walls, m.
const BACK = 0.03;
const PANE = 0.08;
const SKIN = 0.12;

/** Of a floor's step out past the one below, what a panel's foot stands out. */
const TOE = 0.45;

// Greys.
const CONCRETE = 0xbababa;
const PANELS = [0xb8b8b8, 0xbcbcbc, 0xb4b4b4, 0xbebebe] as const;
const SOFFIT = 0x9c9c9c;
const COPING = 0xacacac;
const COLUMN = 0xa6a6a6;
const DARK = 0x3a3a3a;
const RIB = 0x565656;
const MARBLE = 0xd6d6d6;
const WHITE = 0xe6e6e6;
const RAIL = 0x9a9a9a;

const OFFICE: Look = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0.1 };
const FOYER: Look = { tone: 0.06, day: 0.6, night: 0.12, mesh: 0.15 };

const dot = (p: Place, q: Place) => p[0] * q[0] + p[1] * q[1];

/** `t` m along a side from its parapet's left end, on a floor's wall. */
function onWall(floor: number, side: number, t: number): Station {
  const { corners } = FLOORS[floor];
  const [a, b] = [corners[side], corners[(side + 1) % 4]];
  const d = unit(sub(b, a));
  const from = dot(sub(a, FLOORS[PARAPET].corners[side]), d);

  return { at: along(a, d, t - from), out: [-d[1], d[0]] };
}

/** Where a floor's wall starts and ends along a side, m. */
function ends(floor: number, side: number): [number, number] {
  const { corners } = FLOORS[floor];
  const [a, b] = [corners[side], corners[(side + 1) % 4]];
  const d = unit(sub(b, a));
  const from = dot(sub(a, FLOORS[PARAPET].corners[side]), d);

  return [from, from + Math.hypot(...sub(b, a))];
}

const set = ([x, z]: Place, y: number): Vec => [x, y, z];

const off = ({ at, out }: Station, far: number): Place => along(at, out, far);

/** The same each time, and different for each: 0 to 1. */
const roll = (n: number) => {
  let k = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0;
  k = Math.imul(k ^ (k >>> 12), 0x297a2d39) >>> 0;

  return ((k ^ (k >>> 15)) >>> 0) / 4294967296;
};

/** A flat face along a side, `out` m from a floor's wall. */
function face(
  b: ModelBuilder,
  floor: number,
  side: number,
  [from, to]: readonly [number, number],
  [low, high]: readonly [number, number],
  out: number
) {
  const [p, q] = [onWall(floor, side, from), onWall(floor, side, to)];
  const inside = off(p, -5);
  b.quad(
    set(inside, (low + high) / 2),
    set(off(p, out), low),
    set(off(q, out), low),
    set(off(q, out), high),
    set(off(p, out), high)
  );
}

/** The underside of a floor, out past the one below. */
function underside(b: ModelBuilder, floor: number, side: number) {
  const y = FLOORS[floor].foot - 0.02;

  const [near, far] = [floor - 1, floor].map((k) => {
    const [from, to] = ends(k, side);
    const more = k === floor ? SKIN : 0;

    return [
      off(onWall(k, side, from - more), more),
      off(onWall(k, side, to + more), more),
    ];
  });

  b.quad(
    set(near[0], y + 5),
    set(near[0], y),
    set(near[1], y),
    set(far[1], y),
    set(far[0], y)
  );
}

/**
 * A panel between two slots: it leans out from its foot to a crease, and then
 * goes straight up into the floor above.
 */
function panel(
  b: ModelBuilder,
  floor: number,
  side: number,
  [from, to]: readonly [number, number]
) {
  const foot = FLOORS[floor].foot + 0.7;
  const head = FLOORS[floor + 1].foot;
  const crease = head - 0.85;

  const at = (t: number, share: number, y: number): Vec => {
    const near = onWall(floor, side, t);
    const above = onWall(floor + 1, side, t);
    const step = dot(sub(above.at, near.at), near.out);

    return set(off(near, share ? step * share + SKIN : BACK), y);
  };

  const outline = (t: number) => [
    at(t, 0, foot),
    at(t, TOE, foot),
    at(t, 1, crease),
    at(t, 1, head),
    at(t, 0, head),
  ];

  const [l, r] = [outline(from), outline(to)];
  const inside = at((from + to) / 2, TOE / 2, (foot + head) / 2);

  for (let i = 0; i < 3; i++) b.quad(inside, l[i], r[i], r[i + 1], l[i + 1]);
  b.polygon(inside, l);
  b.polygon(inside, r);
}

function offices(b: ModelBuilder, glass: PaneBuilder) {
  SIDES.forEach(({ start, last, slots }, side) => {
    slots.forEach((list, i) => {
      const floor = i + 1;
      const { foot } = FLOORS[floor];
      const head = FLOORS[floor + 1].foot;
      const sill = foot + 1.72;
      const [l, r] = ends(floor, side);
      const left = (k: number) => start + k * PITCH;
      const doors = side === WEST && floor === 1;

      const spans: [number, number][] = doors
        ? [
            [l, DOORS[0]],
            [DOORS[1], r],
          ]
        : [[l, r]];

      // Concrete under the windows, and the rooms behind them.
      for (const [from, to] of spans) {
        b.use(CONCRETE);
        face(
          b,
          floor,
          side,
          [from === l ? from - SKIN : from, to === r ? to + SKIN : to],
          [foot, sill],
          SKIN
        );

        const rooms = Math.round((to - from) / (3 * PITCH));

        for (let n = 0; n < rooms; n++) {
          const seed = side * 1009 + floor * 211 + Math.round(from) * 17 + n;
          const lit = roll(seed) > 0.55;
          b.use(
            0x343434,
            lit ? (roll(seed + 7) > 0.5 ? 0x8a8a8a : 0x666666) : 0x0a0a0a
          );
          const room = (to - from) / rooms;
          face(
            b,
            floor,
            side,
            [from + n * room, from + (n + 1) * room],
            [sill, head],
            BACK
          );
        }
      }

      // The corners' windows are in panes. The slots' frames are their panels.
      const [near, far] = [left(0) + SLOT, left(last)];

      const pane = (from: number, to: number, bay: number) =>
        glass.bay(onWall(floor, side, from), onWall(floor, side, to), {
          bay,
          off: PANE,
          foot: [sill, sill],
          head: [head, head],
          lookAt: OFFICE,
        });

      for (const [from, to] of [
        [l - PANE, near],
        [far, r + PANE],
      ]) {
        const panes = Math.max(2, Math.round((to - from) / 1.05));

        for (let n = 0; n < panes; n++)
          pane(
            from + ((to - from) * n) / panes,
            from + ((to - from) * (n + 1)) / panes,
            100 + n
          );
      }

      if (doors) {
        pane(near, DOORS[0], 0);
        pane(DOORS[1], far, 1);
      } else pane(near, far, 0);

      // The panels: from each slot to the next.
      const edges = [
        near,
        ...list.flatMap((k) => [left(k), left(k) + SLOT]),
        far,
      ];

      for (let n = 0; n < edges.length; n += 2) {
        const [from, to] = [edges[n], edges[n + 1]];
        b.use(PANELS[Math.floor(roll(side * 311 + floor * 97 + n) * 4)]);

        if (doors && from < DOORS[0] && to > DOORS[1]) {
          panel(b, floor, side, [from, DOORS[0]]);
          panel(b, floor, side, [DOORS[1], to]);
        } else panel(b, floor, side, [from, to]);
      }
    });

    b.use(SOFFIT);

    for (const floor of [2, 3, 4]) underside(b, floor, side);
    b.use(0x7c7c7c);
    underside(b, 1, side);

    // The parapet, and the cap along it.
    const [l, r] = ends(PARAPET, side);
    b.use(CONCRETE);
    face(
      b,
      PARAPET,
      side,
      [l - SKIN, r + SKIN],
      [FLOORS[PARAPET].foot - 0.02, ROOF],
      SKIN
    );
    b.use(COPING);
    flat(
      b,
      [
        off(onWall(PARAPET, side, l - SKIN), SKIN),
        off(onWall(PARAPET, side, r + SKIN), SKIN),
        off(onWall(PARAPET, side, r - 0.55), -0.55),
        off(onWall(PARAPET, side, l + 0.55), -0.55),
      ],
      ROOF + 0.02
    );
  });
}

/** Columns under every fourth slot, out in front of the ground floor's glass. */
function columns(b: ModelBuilder) {
  const under: readonly (readonly number[])[] = [
    run(2, 34, 4),
    [0, 4, 8, 12, 16, 26, 30],
    run(2, 34, 4),
    run(2, 30, 4),
  ];

  const foot = FLOORS[0].foot - 0.05;
  const head = FLOORS[1].foot;

  under.forEach((list, side) => {
    for (const k of list) {
      const t = SIDES[side].start + k * PITCH + SLOT / 2;

      // Each flares at its head.
      for (const [half, near, far, low, high] of [
        [0.58, 0.1, 0.82, foot, head - 0.36],
        [0.75, 0.02, 0.92, head - 0.36, head],
      ]) {
        const [p, q] = [onWall(0, side, t - half), onWall(0, side, t + half)];
        const inside = set(off(onWall(0, side, t), 0.4), (low + high) / 2);
        const [a, c] = [off(p, far), off(q, far)];
        const [d, e] = [off(p, near), off(q, near)];
        b.use(COLUMN, 0x080808);

        for (const [u, v] of [
          [a, c],
          [d, a],
          [c, e],
        ])
          b.quad(inside, set(u, low), set(v, low), set(v, high), set(u, high));

        if (half > 0.6)
          b.quad(inside, set(a, low), set(c, low), set(e, low), set(d, low));
      }
    }
  });
}

/** The glass box over the doors, and the hall behind it. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const [from, to]: [Place, Place] = [
    [-28.02, 4],
    [-28.56, 13.85],
  ];

  const way = unit(sub(to, from));
  const out: Place = [-way[1], way[0]];
  const width = Math.hypot(...sub(to, from));
  const at = (u: number): Station => ({ at: along(from, way, u), out });
  const [low, high] = [5.5, 10.1];
  const rows = [low, 7.05, 8.6, high];
  // The council's model is open here, from its left leg to its right one.
  const open = [2.13, 7.85] as const;

  const [x, z] = off(at(open[0]), 0.09);

  fill(
    b,
    glass,
    {
      at: [x, z],
      right: [way[0], way[1]],
      width: open[1] - open[0],
      foot: 5.42,
      roof: [high, high],
      deep: 2.2,
      panes: rows.slice(1).flatMap((y, i) =>
        [0, 1].map((k): [number, number, number, number] => {
          const pane = (open[1] - open[0]) / 2;

          return [k * pane, (k + 1) * pane, rows[i], y];
        })
      ),
      doors: [],
    },
    { seed: 88, look: FOYER }
  );

  const legs: [Station, Station][] = [
    [at(0), at(open[0])],
    [at(open[1]), at(width)],
    // Its ends, square to the front.
    [
      { at: along(from, out, -1.1), out: [-way[0], -way[1]] },
      { at: from, out: [-way[0], -way[1]] },
    ],
    [
      { at: to, out: way },
      { at: along(to, out, -1.1), out: way },
    ],
  ];

  legs.forEach(([p, q], i) => {
    b.use(0x3e3e3e, 0x5a5a5a);
    b.quad(
      set(off(p, -3), 8),
      set(off(p, 0.02), 2.12),
      set(off(q, 0.02), 2.12),
      set(off(q, 0.02), high),
      set(off(p, 0.02), high)
    );

    for (const [k, y] of [2.3, ...rows.slice(1)].entries())
      if (k)
        glass.bay(p, q, {
          bay: 40 + i * 2,
          off: 0.06,
          foot: [k === 1 ? 2.3 : rows[k - 1], k === 1 ? 2.3 : rows[k - 1]],
          head: [y, y],
          sill: rows[k - 1],
          rise: rows[k] - rows[k - 1],
          lookAt: FOYER,
        });
  });

  // The dark edge of the canopy over the doors, and the box's lid.
  b.use(DARK);
  board(b, off(at(-0.1), 0.2), off(at(width + 0.1), 0.2), [5.18, 5.5], 0.5);
  b.use(0x6a6a6a);
  flat(
    b,
    [off(at(0), 0.1), off(at(width), 0.1), off(at(width), -1), off(at(0), -1)],
    high + 0.03
  );
}

/** White marble round the room for the treaty and the petition, by the doors. */
function marble(b: ModelBuilder) {
  const out = 0.05;
  const [low, high] = [2.05, 7.08];

  // Round it, from where it leaves the wall by the corner.
  const round: Place[] = [
    [-25.08, -18.64 - out],
    [-27.9, -18.8 - out],
    [-30.11 - out, -18.93 - out],
    [-30.5 - out, -12.17 + out],
    [-28.29, -12.05 + out],
    [-25.43, -11.89 + out],
  ];

  const middle: Place = [-28.5, -15.5];
  const heights = [5.4, high, high, high, 5.4];

  for (let i = 1; i < round.length; i++) {
    const [p, q] = [round[i - 1], round[i]];
    const top = heights[i - 1];
    b.use(MARBLE);
    wall(b, p, q, low, top, middle);
    b.use(0xa8a8a8);

    // The joints between its slabs.
    for (const y of [3.3, 4.55, 5.8])
      if (y < top - 0.3)
        wall(b, joint(p, q), joint(q, p), y - 0.015, y + 0.015, middle);
  }

  b.use(MARBLE);
  flat(b, round.slice(1, 5), high);

  // Slabs of it stand along the wall as far as the corner's column.
  for (const z of [-20, -21.9, -23.8])
    board(b, [-24.62, z - 0.75], [-24.53, z + 0.75], [low, 5.1], 0.12);
}

/** Just off a wall's face at `p`, for a line drawn on it toward `q`. */
function joint(p: Place, q: Place): Place {
  const middle: Place = [-28.5, -15.5];
  const out = unit(sub(along(p, sub(q, p), 0.5), middle));

  return along(p, out, 0.02);
}

/** The terrace's corner on the street: dark ribbed concrete, and the name. */
function terrace(b: ModelBuilder) {
  const corner: Place = [-34.72, 26.57];
  const stair: Place = [-34.14, 14.75];
  const lane: Place = [-23.7, 27.2];

  // The steps' height beside the wall, m.
  const steps = (z: number) =>
    z < 17.6
      ? 2.12 - ((z - 14.7) * 1.4) / 2.9
      : z < 19.3
        ? 0.72
        : z < 22.36
          ? 0.52 - ((z - 19.4) * 1.5) / 2.95
          : -9;

  const ribs = (from: Place, to: Place, tiers: [number, number][]) => {
    const way = unit(sub(to, from));
    const out: Place = [-way[1], way[0]];
    const length = Math.hypot(...sub(to, from));
    const count = Math.floor(length / 0.48);

    for (let i = 0; i < count; i++) {
      const middle = along(from, way, ((i + 0.5) / count) * length);
      const l = along(along(middle, way, -0.13), out, 0.02);
      const r = along(along(middle, way, 0.13), out, 0.02);
      const tip = along(middle, out, 0.15);
      const inside = along(middle, out, -1);
      b.use(i % 3 ? RIB : 0x4e4e4e);

      for (const [foot, high] of tiers) {
        const low = Math.max(foot, steps(middle[1]) + 0.3);

        if (high - low < 0.4) continue;

        for (const p of [l, r])
          b.quad(
            set(inside, (low + high) / 2),
            set(p, low),
            set(tip, low),
            set(tip, high),
            set(p, high)
          );
      }
    }
  };

  const tiers: [number, number][] = [
    [-0.2, 2.75],
    [-4.4, -0.45],
  ];

  ribs(stair, along(corner, unit(sub(stair, corner)), 0.35), tiers);
  ribs(along(corner, unit(sub(lane, corner)), 0.35), lane, tiers);

  // The two lines of its name, on thin rods. Only their faces are kept: on
  // letters this small the rest would never be seen.
  const way = unit(sub(corner, [-34.51, 22.35]));
  const letters = new ModelBuilder();
  const size = 0.235;

  const lines = [
    "NATIONAL LIBRARY OF NEW ZEALAND",
    "TE PUNA MATAURANGA O AOTEAROA",
  ];

  const wide = widthOf(lines[0]) * size;

  lines.forEach((text, i) => {
    const y = 2.05 - i * 0.55;
    const from = along(along(corner, way, -wide - 0.8), [-1, 0], 0.17);
    sign(letters, text, set(from, y), way, { size, weight: 0.22, depth: 0.05 });
    b.use(RAIL);

    for (const up of [0.04, 0.2])
      board(
        b,
        along(from, way, -0.15),
        along(from, way, wide + 0.15),
        [y + up, y + up + 0.02],
        0.02
      );
  });

  b.use(WHITE, 0x505050);
  const { position, normal } = letters.build().attributes;

  const corners = (i: number): Vec => [
    position.getX(i),
    position.getY(i),
    position.getZ(i),
  ];

  for (let i = 0; i < position.count; i += 3)
    if (normal.getX(i) < -0.95)
      b.triangle([0, 1, 20], corners(i), corners(i + 1), corners(i + 2));

  // The steel rail round its top.
  b.use(RAIL);

  const inner = [
    along(stair, [1, 0], 0.2),
    [-34.5, 26.35],
    [-23.9, 27],
  ] as const;

  for (const [p, q] of [
    [inner[0], inner[1]],
    [inner[1], inner[2]],
  ]) {
    board(b, p, q, [3.62, 3.67], 0.05);

    for (const k of [0, 0.5, 1]) {
      const [x, z] = along(p, sub(q, p), k);
      board(b, [x - 0.02, z], [x + 0.02, z], [3.1, 3.63], 0.04);
    }
  }

  // Pale copings go down either side of the steps.
  b.use(COPING);

  for (const x of [-39.52, -34.36])
    b.loft(
      [
        [14.5, 3.14],
        [17.6, 1.74],
        [19.3, 1.74],
        [22.3, 0.24],
      ].map(([z, y]): Vec[] => {
        const middle = x - (z - 14.5) * 0.045;

        return [
          [middle - 0.24, y, z],
          [middle + 0.24, y, z],
          [middle + 0.24, y + 0.12, z],
          [middle - 0.24, y + 0.12, z],
        ];
      })
    );

  // A tall dark sign, by the wall at the top of them.
  b.use(0x4c4c4c);
  board(b, [-38.68, 7], [-38.78, 8.9], [2, 7.2], 0.18);
}

export const nationalLibrary: Civic = {
  id: "national-library",
  name: "National Library Wellington",
  osm: 25636435,
  site: LIBRARY,
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();
    offices(solid, glass);
    columns(solid);
    entrance(solid, glass);
    marble(solid);
    terrace(solid);

    return { solid: solid.build(), glass: glass.build() };
  },
};
