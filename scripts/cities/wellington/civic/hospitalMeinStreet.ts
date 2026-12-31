import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import {
  box,
  cover,
  flatRoof,
  type Frame,
  jointed,
  lightsIn,
  panel,
  shell,
  slope,
} from "./hospitalGrounds";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington Hospital's Total Energy Centre on Mein Street, which has made its
// power, steam and cooling since 1981: a windowless castle of raw concrete, with
// a heavy band round its top, air shafts in pairs up its walls, thin steel
// flues, and fans and chillers behind the parapets. The staff gym's on its north
// side. The engineers were Kerslake and Partners, and Edwards Clendon.
//
// The plan, heights and flues are the council's 2022 blocks, and the walls are
// measured off its own aerial photos of that year; what stands on the roofs is
// off the one of 2025. How the concrete's put together is off the photo from
// Mein Street in Engineering New Zealand's heritage record.
//
// Guessed: how tall the newer chillers are, how far in the lower walls stand,
// and the foot of the walls behind the trees.

/** `u` is away from Mein Street to the north, `v` along it to the east. */
const ax = axes(-12);

const CONCRETE = 0x8c8c8c;
const PIER = 0x969696;
const ROUGH = 0x5a5a5a;
const UNDER = 0x6a6a6a;
const LOUVRE = 0xa2a2a2;
const DARK = 0x464646;
const STEEL = 0x8e8e8e;
const WHITE = 0xb0b0b0;
const FOOT = -11;

/** How far in the lower walls are from the band over them. */
const DEEP = 0.7;

/** The two parts of it: the engines' to the east, and the boilers'. */
const EAST = { along: [-16, 4.4], across: [2.3, 38.2], top: 8 } as const;
const WEST = { along: [-16, 6.6], across: [-29.2, 2.3], top: 4.2 } as const;

const square = ([south, north]: Span, [west, east]: Span): Place[] =>
  (
    [
      [south, west],
      [south, east],
      [north, east],
      [north, west],
    ] as const
  ).map(([u, v]) => ax.place(u, v));

/** The band round the top, with a sloping underside, from `l` to `r`. */
function crown(wall: Elevation, u: Span, top: number) {
  const low = top - 3;

  wall.b.use(CONCRETE);
  wall.moulding(u, [
    [-DEEP - 0.1, low - 0.55],
    [0, low],
    [0, top],
    [-0.6, top],
  ]);

  // The joints between its panels.
  jointed(wall, u, [low, top], { paint: 0x747474, across: 3.4, up: 9 });
}

/** An air shaft up a wall: a pier, and a louvred box at the top of it. */
function shaft(wall: Elevation, [l, r]: Span, top: number) {
  const { b } = wall;

  b.use(PIER);
  wall.block([l + 0.14, r - 0.14], [FOOT, top - 3.7], 0.9, -DEEP, "upright");
  b.use(0x929292);
  wall.moulding(
    [l, r],
    [
      [-0.9, top - 4],
      [0.8, top - 4],
      [1.25, top - 3.55],
      [1.25, top - 0.35],
      [0.8, top],
      [-0.9, top],
    ]
  );

  const inside: Span = [l + 0.28, r - 0.28];
  const up: Span = [top - 3.3, top - 0.65];
  panel(wall, inside, up, 0x565656, 1.27);
  b.use(LOUVRE);

  for (let i = 0; i < 9; i++) {
    const y = up[0] + ((up[1] - up[0]) * (i + 0.2)) / 9;
    patch(wall, inside, [y, y + 0.17], 1.29);
  }
}

/** A stretch of dark slats in the band, beside the shafts. */
function grille(wall: Elevation, u: Span, y: Span) {
  panel(wall, u, y, DARK, 0.03);
  wall.b.use(0x666666);

  for (let at = y[0] + 0.12; at < y[1] - 0.1; at += 0.26)
    patch(wall, u, [at, at + 0.11], 0.045);
}

/** One of the castle's walls: rough panels between piers, set in under it. */
function side(
  wall: Elevation,
  top: number,
  { ribs, shafts }: { ribs: readonly number[]; shafts: readonly Span[] },
  notch: readonly [left: number, right: number] = [0.9, 0.9]
) {
  const { b, length } = wall;

  // The rough concrete, with a groove at each lift.
  panel(wall, [DEEP, length - DEEP], [FOOT, top - 3], ROUGH, -DEEP);
  b.use(0x4c4c4c);

  for (let y = top - 6.4; y > FOOT + 2; y -= 2.9)
    patch(wall, [DEEP, length - DEEP], [y - 0.05, y + 0.05], -DEEP + 0.02);

  b.use(PIER);

  for (const u of ribs)
    wall.block(
      [u - 0.22, u + 0.22],
      [FOOT, top - 3.05],
      -0.12,
      -DEEP,
      "upright"
    );

  // The band stops short of a corner where two of them meet.
  crown(wall, [notch[0], length - notch[1]], top);
  b.use(UNDER);

  for (const [l, r] of [
    [0, notch[0]],
    [length - notch[1], length],
  ])
    if (r > l + 0.1) patch(wall, [l, r], [top - 3.4, top], -DEEP);

  for (const u of shafts) shaft(wall, u, top + (top > 6 ? 2.1 : 1.9));
}

/** A flue: a thicker foot, a round pipe, and strips that wind up it. */
function flue(
  b: ModelBuilder,
  [u, v]: Place,
  [foot, top]: Span,
  radius: number,
  winding: boolean
) {
  const before = b.sides;
  b.sides = 7;
  b.use(0x7c7c7c);
  b.cylinder(ax.at(u, v, foot), ax.at(u, v, foot + 2.2), radius * 1.9);
  b.use(STEEL);
  b.cylinder(ax.at(u, v, foot + 2), ax.at(u, v, top), radius);
  b.use(DARK);
  b.cylinder(ax.at(u, v, top - 0.1), ax.at(u, v, top + 0.04), radius * 0.8);
  b.sides = before;

  // It's wound with a strip on the taller ones, and only banded on the rest.
  const steps = winding ? 6 : 1;
  const rise = winding ? 0.42 : 1.35;
  const n = Math.floor((top - foot - 5) / rise);
  b.use(winding ? 0x5e5e5e : 0x767676);

  for (let i = 0; i < n; i++) {
    const y = foot + 4 + i * rise;

    if (!winding) {
      b.sides = 6;
      b.cylinder(ax.at(u, v, y), ax.at(u, v, y + 0.12), radius * 1.14);
      b.sides = before;
      continue;
    }

    const [p, q] = [i, i + 1].map((k): Place => {
      const angle = (k / steps) * Math.PI * 2;

      return [
        u + Math.cos(angle) * radius * 1.2,
        v + Math.sin(angle) * radius * 1.2,
      ];
    });

    b.quad(
      ax.at(u, v, y + rise / 2),
      ax.at(...p, y),
      ax.at(...q, y + rise),
      ax.at(...q, y + rise + 0.2),
      ax.at(...p, y + 0.2)
    );
  }
}

/** A round fan in a ring, seen from above: `spokes` or blades across it. */
function fan(
  b: ModelBuilder,
  [u, v]: Place,
  y: number,
  radius: number,
  paint: number,
  spokes = 4
) {
  const points = Array.from({ length: 12 }, (_, i): Place => {
    const angle = ((i + 0.5) / 12) * Math.PI * 2;

    return [Math.cos(angle), Math.sin(angle)];
  });

  const at = (k: number) =>
    points.map(([p, q]) => ax.place(u + p * radius * k, v + q * radius * k));

  const [outer, inner] = [at(1), at(0.86)];

  shell(b, outer.toReversed(), [y - 0.7, y], 0x808080);
  b.use(paint);

  outer.forEach((p, i) => {
    const j = (i + 1) % 12;
    slope(b, [
      [...p, y],
      [...outer[j], y],
      [...inner[j], y],
      [...inner[i], y],
    ]);
  });

  b.use(0x3e3e3e);
  cover(b, inner, y - 0.25);
  b.use(paint);

  for (let i = 0; i < spokes; i++) {
    const angle = (i / spokes) * Math.PI;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [a, w] = [radius * 0.88, 0.06];

    slope(b, [
      [...ax.place(u + c * a - s * w, v + s * a + c * w), y - 0.08],
      [...ax.place(u + c * a + s * w, v + s * a - c * w), y - 0.08],
      [...ax.place(u - c * a + s * w, v - s * a - c * w), y - 0.08],
      [...ax.place(u - c * a - s * w, v - s * a + c * w), y - 0.08],
    ]);
  }
}

/** The engines' part, whose roof is a deep well full of pipes. */
function east(b: ModelBuilder) {
  const { along, across, top } = EAST;
  const [s, n] = along;
  const [w, e] = across;

  // What the walls stand on, and the parapet round the well.
  flatRoof(b, square([s + 0.55, n - 0.55], [w, e - 0.55]), [4.5, top - 0.02], {
    kerb: CONCRETE,
    roof: 0x8e8e8e,
    wide: 0.5,
  });

  side(
    ax.side(b, [s, w], [s, e]),
    top,
    {
      ribs: [0.4, 9.5, 14.9, 20.6, 24.4, 34.6],
      shafts: [
        [4.9, 6.6],
        [8.7, 10.4],
        [25.7, 27.4],
        [29.4, 31.1],
      ],
    },
    [0, 0.9]
  );

  side(ax.side(b, [s, e], [n, e]), top, {
    ribs: [9.2],
    shafts: [
      [1.7, 3.4],
      [4.9, 6.7],
      [11.4, 13.3],
      [14.7, 16.5],
    ],
  });

  side(
    ax.side(b, [n, e], [n, w]),
    top,
    {
      ribs: [13.1, 19.3, 22.6],
      shafts: [
        [2.2, 3.9],
        [5.4, 7.1],
        [25.3, 27.1],
        [29.6, 31.3],
      ],
    },
    [0.9, 0]
  );

  // Its west side shows over the boilers' roof.
  const inner = ax.side(b, [n, w], [s, w]);
  panel(inner, [0, inner.length], [1.4, top], CONCRETE, 0.02);

  for (const u of [
    [2, 3.4],
    [12, 13.2],
  ] as const)
    panel(inner, u, [2, 4.2], DARK, 0.04);

  // The housing between the two north shafts, which runs in over the roof.
  b.use(0x808080);
  ax.block(b, [0.9, n - 0.6], [6.9, 13], [4.5, 7.9]);
  b.use(DARK);
  ax.deck(b, [1.2, n - 0.9], [7.6, 12.3], 7.92);

  // Cooling towers, each with two fans.
  for (const [from, to, fans] of [
    [19.4, 26.6, [21.2, 24.8]],
    [28, 35.4, [29.9, 33.6]],
  ] as const) {
    b.use(0x6e6e6e);
    ax.block(b, [-4.7, 1.2], [from, to], [4.5, 6.9]);
    b.use(0x585858);

    for (let v = from + 0.5; v < to; v += 0.9)
      ax.deck(b, [-4.6, 1.1], [v, v + 0.35], 6.92);

    for (const v of fans) fan(b, [-2, v], 7.8, 1.45, 0xb8b8b8);
  }

  // The rest of what fills it: pale plant rooms, a long duct and silencers.
  for (const [u, v, y, hex] of [
    [[-4.6, -0.8], [4, 11.4], 5, 0xb0b0b0],
    [[-6, -1.2], [13.6, 18.2], 4.9, 0xa4a4a4],
    [[-9.3, -7.9], [4.2, 29], 5.7, 0x8a8a8a],
    [[-14.6, -11.6], [4.4, 6], 5.2, 0x9a9a9a],
    [[-13.6, -12.4], [8, 13], 4.9, 0xa8a8a8],
    [[-6.2, -4.9], [33.5, 37], 7.7, 0x8c8c8c],
  ] as const) {
    b.use(hex);
    ax.block(b, u, v, [4.5, y]);
  }

  b.use(0x6a6a6a);

  for (let v = 5; v < 29; v += 2.4)
    ax.deck(b, [-9.35, -7.85], [v, v + 0.12], 5.72);

  const stacks: readonly Place[] = [
    [-11, 15.6],
    [-9.3, 17.8],
    [-11, 28],
    [-9.7, 30.4],
  ];

  for (const [i, place] of stacks.entries()) {
    flue(b, place, [4.5, 24.8], 0.34, true);

    // The engine's silencer lies at an angle beside it.
    const [u, v] = place;
    b.use(i % 2 ? 0xa0a0a0 : 0x7a7a7a);
    b.sides = 7;
    b.cylinder(
      ax.at(u - 0.4, v + 0.9, 5.3),
      ax.at(u - 3.3, v + 2.4, 5.3),
      0.62
    );
    b.sides = 8;
  }
}

/** The boilers' part: chillers in the open, behind a lower parapet. */
function west(b: ModelBuilder) {
  const { along, across, top } = WEST;
  const [s, n] = along;
  const [w, e] = across;
  const deck = 1.7;

  flatRoof(b, square([s + 0.55, n], [w + 0.55, e]), [deck, top - 0.02], {
    kerb: CONCRETE,
    roof: 0x747474,
    wide: 0.45,
  });

  side(
    ax.side(b, [s, w], [s, e]),
    top,
    {
      ribs: [15.8, 31.2],
      shafts: [
        [5.4, 7.1],
        [9.2, 11],
        [20.4, 22.1],
        [24.2, 26],
      ],
    },
    [0.9, 0]
  );

  const lane = ax.side(b, [n, w], [s, w]);
  side(
    lane,
    top,
    {
      ribs: [0.4, 11],
      shafts: [
        [1.2, 2.7],
        [4.8, 6.5],
        [15.3, 16.9],
        [19.1, 20.7],
      ],
    },
    [0, 0.9]
  );

  for (const u of [
    [13.2, 15.2],
    [17, 19],
  ] as const)
    grille(lane, u, [1.35, top - 0.1]);

  // A pale patch of new roof, with the old plant's marks beside it.
  b.use(0xacacac);
  ax.deck(b, [-6.4, 5.2], [-6.7, 1.7], deck + 0.02);
  ax.deck(b, [-6.4, -1], [-9.9, -6.7], deck + 0.02);

  // The three cooling towers by the street.
  for (const v of [-14.8, -7.4, -1.2]) {
    b.use(0xa6a6a6);
    ax.block(b, [-13.2, -7], [v - 1.65, v + 1.65], [deck + 0.5, 3.8]);
    b.use(0x5e5e5e);
    ax.block(b, [-13, -7.2], [v - 1.5, v + 1.5], [deck, deck + 0.5]);

    for (const u of [-11.6, -8.6]) fan(b, [u, v], 4.5, 1.3, 0x949494, 3);
  }

  // Four long chillers from after the survey, with small fans in rows.
  for (const v of [-23.4, -18.6, -13.4, -8.4]) {
    b.use(0x888888);
    ax.block(b, [-1.4, 4.5], [v - 1, v + 1], [deck + 0.2, 3.9]);
    b.use(0x444444);

    for (let i = 0; i < 5; i++)
      for (const at of [v - 0.48, v + 0.48])
        ax.deck(
          b,
          [-1.15 + i * 1.16, -0.35 + i * 1.16],
          [at - 0.38, at + 0.38],
          3.92
        );
  }

  // Two tanks under covers, and the boilers' flues along its north side.
  for (const v of [-20.4, -18]) {
    b.use(0x5e5e5e);
    ax.block(b, [-6.6, -4.7], [v - 0.8, v + 0.8], [deck, deck + 1.5]);
  }

  for (const v of [-26.4, -23.05, -19.55, -15.75, -10.85])
    flue(b, [9.2, v], [1.3, 24.4], 0.3, false);

  // The rail along the parapet.
  b.use(0x9a9a9a);

  for (const y of [top + 0.5, top + 0.95])
    bar(lane, [7.6, 14.8], [y, y + 0.05], -0.4, -0.45);

  for (let u = 7.6; u <= 14.8; u += 1.8)
    lane.block([u, u + 0.05], [top, top + 1], -0.4, -0.45, "upright");
}

/** The low rooms beyond, between fins that come out of the wall. */
function north(b: ModelBuilder, glass: PaneBuilder) {
  const [w, e] = [-28.9, -12.2];

  for (const [from, to, y, hex] of [
    [6.6, 12.4, 1.4, 0x747474],
    [12.4, 17.4, 2.7, 0x949494],
    [17.4, 22.6, 2.5, 0x969696],
    [22.6, 27.4, 0.1, 0x929292],
    [27.4, 35.4, 0, 0x929292],
  ]) {
    shell(b, square([from, to], [w, e]), [FOOT, y], 0x646464);
    b.use(hex);
    cover(b, square([from, to], [w, e]), y);
  }

  // The passage behind them, along the gym's foot.
  shell(b, square([6.6, 35.4], [e, -10.3]), [FOOT, 0], 0x646464);
  b.use(0x5a5a5a);
  cover(b, square([6.6, 35.4], [e, -10.3]), 0.02);

  b.use(CONCRETE);

  for (const [u, y] of [
    [7.4, 1.9],
    [12.4, 3],
    [17.4, 2.95],
    [22.5, 2.8],
    [28.2, 1.3],
    [33.2, 1.1],
  ])
    ax.block(b, [u - 0.16, u + 0.16], [-30.1, e], [FOOT, y]);

  b.use(CONCRETE);
  ax.block(b, [35.1, 35.45], [w, e], [FOOT, 0.5]);

  // One of the bays has a pale wall of small square openings.
  const lane = ax.side(b, [27.3, w], [22.7, w]);
  panel(lane, [0.2, 4.4], [-7.3, -3.2], 0xa0a0a0, 0.04);
  lane.b.use(DARK);

  for (let i = 0; i < 5; i++)
    for (let k = 0; k < 4; k++)
      patch(
        lane,
        [0.45 + i * 0.83, 0.95 + i * 0.83],
        [-6.5 + k * 0.62, -6.2 + k * 0.62],
        0.06
      );

  const doors = ax.side(b, [33, w], [28.4, w]);
  panel(doors, [1, 2.6], [-6.8, -4.6], 0x7a7a7a, 0.04);
  panel(doors, [3.4, 4.2], [-5, -3.6], DARK, 0.04);

  // The lone flue on the north side, in a concrete slot of its own.
  b.use(0x969696);
  ax.block(b, [35.4, 37], [-23.4, -23], [FOOT, 1.3]);
  ax.block(b, [35.4, 37], [-19.6, -19.2], [FOOT, 1.3]);
  ax.block(b, [35.4, 36.8], [-23, -19.6], [FOOT, -3]);
  flue(b, [36.1, -21.3], [-2, 24.5], 0.3, false);

  gym(b, glass);
}

const window: Frame = { paint: WHITE, bars: [], thin: 0.08, lit: 0.6 };

/** The gym: white, with strips of glass under its flat grey roof. */
function gym(b: ModelBuilder, glass: PaneBuilder) {
  const hall = square([5.8, 25], [-10.4, 2.3]);
  const end = square([25, 35.3], [-11.2, 6.55]);

  shell(b, hall, [-1, 3.8], WHITE);
  flatRoof(b, hall, [3.55, 3.8], { kerb: 0xb4b4b4, roof: 0x808080, wide: 0.5 });
  shell(b, end, [0.2, 3.5], WHITE);
  shell(b, end, [-9, 0.2], 0x666666);
  flatRoof(b, end, [3.35, 3.6], { kerb: 0x808080, roof: 0xa8a8a8, wide: 0.35 });

  const inner = ax.side(b, [25, -10.4], [5.8, -10.4]);
  const yard = ax.side(b, [5.8, 2.3], [25, 2.3]);
  const front = ax.side(b, [35.3, 6.55], [35.3, -11.2]);
  const east = ax.side(b, [25, 6.55], [35.3, 6.55]);

  for (const wall of [front, east]) {
    b.use(0x7e7e7e);
    bar(wall, [0, wall.length], [2.65, 3.6], 0.12);
    b.use(WHITE);
    bar(wall, [0, wall.length], [0.2, 0.95], 0.1);
  }

  lightsIn(front, glass, [0.9, 16.9], [1.1, 2.6], { ...window, across: 12 });
  lightsIn(east, glass, [0.8, 9.4], [1.1, 2.6], { ...window, across: 7 });
  lightsIn(inner, glass, [0.6, 18.4], [1.9, 3.2], { ...window, across: 12 });

  b.use(0x7e7e7e);
  bar(yard, [0, yard.length], [2.95, 3.8], 0.12);
  panel(yard, [15.2, 17.4], [-0.4, 2.2], 0x4e4e4e, 0.03);

  for (const l of [2.2, 7.4])
    lightsIn(yard, glass, [l, l + 2.6], [1.3, 2.5], { ...window, across: 3 });

  // Vents and ducts on its roof.
  for (const [u, v, half, wide] of [
    [18.6, -5, 0.35, 0.35],
    [21.9, -1.2, 0.35, 2.4],
    [17.2, -1.4, 0.25, 1.7],
    [15.4, -0.6, 0.25, 1.2],
    [9.4, -0.8, 0.45, 1.3],
    [27, 4.6, 0.4, 0.4],
  ]) {
    b.use(0xaeaeae);
    ax.block(b, [u - half, u + half], [v - wide, v + wide], [3.4, 4.3]);
  }

  // Seams across the end's roof, and the way the grey one's laid.
  b.use(0x969696);

  for (let v = -9.5; v < 6; v += 1.6)
    ax.deck(b, [25.4, 34.9], [v, v + 0.07], 3.37);
}

export const hospitalMeinStreet: Civic = {
  id: "hospital-mein-street",
  name: "Wellington Hospital Total Energy Centre",
  osm: 561924104,
  site: [1749239.9, 5425289.4, 44.5],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    east(b);
    west(b);
    north(b, glass);
    box(
      ax.side(b, [35.4, -29], [33.4, -29]),
      [0, 1.7],
      [FOOT, 1.2],
      [0, 1.6],
      CONCRETE
    );

    return { solid: b.build(), glass: glass.build() };
  },
};
