import { ShapeUtils, Vector2 } from "three/webgpu";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { block, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { board, from, type Look, PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// 1 Whitmore Street, the rounded glass wedge of 2023 where Whitmore Street
// meets the quays: by Jasmax. The council's survey caught it half built, in
// scaffolding with a crane over it, so this is the whole building.
//
// Its plan is the outline drawn for OpenStreetMap, which the aerial photo of
// 2025 agrees with. The heights of its floors and of the podium are measured
// off Tom Ackroyd's photo of 2024 from the corner by the wharves; the panes,
// each floor's a third of a pane on from the last, are from that, L Maule's
// of 2025 and the pictures of the firm that made the glass. The roof, with its
// plant in a well and a terrace sunk in it, is from the 2025 aerial photo and
// a picture from a drone in the Green Building Council's account of it.
//
// Which offices are lit, how far down the well and the terrace go, and the
// rooms in the podium are guesses. Its doors aren't in any photo I found, so
// it has none, and the tenant's sign is left off.

const OUTLINE: readonly Place[] = [
  [-21.7, 11.2],
  [17.2, 29.2],
  [18.5, 29.5],
  [20, 29.6],
  [21.1, 29.3],
  [22.3, 28.5],
  [23.8, 26.9],
  [25.8, 23.9],
  [26.5, 22.3],
  [26.8, 21.3],
  [26.7, 19.7],
  [26.2, 18],
  [23.9, 12.3],
  [20.8, 6],
  [16.7, -1.2],
  [11.6, -9.9],
  [7.7, -16.4],
  [4.4, -21.5],
  [1.4, -25.6],
  [-0.4, -28.1],
  [-1.5, -29],
  [-3.2, -29.7],
  [-4.5, -29.7],
  [-5.9, -29.2],
  [-7.8, -27.5],
  [-9.6, -25],
  [-13.8, -15.9],
  [-22.6, 4.3],
  [-23.3, 6.2],
  [-23.5, 7.9],
  [-23.2, 9.7],
  [-22.7, 10.6],
];

/** Panes round a floor, and how many of them an office has. */
const PANES = 105;
const OFFICE = 3;

/** The fins' feet, the canopy's arms, the dark band over the podium. */
const FOOT = -0.7;
const ARM = 4.7;
const PODIUM = 7.6;
const FIRST = 8.3;
const STOREY = 3.914;
const FLOORS = 12;
const EAVE = 59.6;
const ROOF = 61.3;

const WHITE = 0xc4c4c4;
const METAL = 0xaeaeae;
const DARK = 0x3a3a3a;
const STONE = 0x828282;
const PALE = 0x9c9c9c;

const OFFICES: Look = { tone: 0.075, day: 0.84, night: 0.14, mesh: 0 };
const SHOP: Look = { tone: 0.05, day: 0.4, night: 0.12, mesh: 0 };
const RAIL: Look = { tone: 0.2, day: 0.3, night: 0.3, mesh: 0 };

const lengths = OUTLINE.map((p, i) => {
  const q = OUTLINE[(i + 1) % OUTLINE.length];

  return Math.hypot(q[0] - p[0], q[1] - p[1]);
});

const ROUND = lengths.reduce((sum, length) => sum + length, 0);

/** So far round the outline, from the west corner by the south side. */
function placeAt(distance: number): Place {
  let left = ((distance % ROUND) + ROUND) % ROUND;
  let i = 0;

  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];

  const [p, q] = [OUTLINE[i], OUTLINE[(i + 1) % OUTLINE.length]];
  const t = left / lengths[i];

  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
}

function stationAt(distance: number): Station {
  const [p, q] = [placeAt(distance - 0.8), placeAt(distance + 0.8)];
  const wide = Math.hypot(q[0] - p[0], q[1] - p[1]);

  return {
    at: placeAt(distance),
    out: [-(q[1] - p[1]) / wide, (q[0] - p[0]) / wide],
  };
}

/** Stations at even steps all the way round, the first one again at the end. */
const round = (steps: number, start = 0) =>
  Array.from({ length: steps + 1 }, (_, i) =>
    stationAt(((i + start) * ROUND) / steps)
  );

/** A strip all round between two lines, each `[out, up]`, facing `[out, up]`. */
function hoop(
  b: ModelBuilder,
  stations: Station[],
  [low, high]: [Span, Span],
  facing: Span
) {
  for (let i = 1; i < stations.length; i++) {
    const [p, q] = [stations[i - 1], stations[i]];
    const corner = (s: Station, [off, y]: Span) => from(s, off, y);

    const inside = from(
      p,
      (low[0] + high[0]) / 2 - facing[0] * 3,
      (low[1] + high[1]) / 2 - facing[1] * 3
    );

    b.quad(
      inside,
      corner(p, low),
      corner(q, low),
      corner(q, high),
      corner(p, high)
    );
  }
}

function storeys(b: ModelBuilder, glass: PaneBuilder) {
  const back = round(PANES / OFFICE);

  for (let floor = 0; floor < FLOORS + 1; floor++) {
    const low = FIRST + STOREY * floor;
    const high = floor === FLOORS ? EAVE : low + STOREY;
    const panes = round(PANES, (floor % 3) / 3);

    for (let i = 0; i < PANES; i++)
      glass.bay(panes[i], panes[i + 1], {
        bay: i,
        off: 0,
        foot: [low, low],
        head: [high, high],
        sill: low,
        rise: high - low,
        lookAt: OFFICES,
      });

    for (let i = 1; i < back.length; i++) {
      // Neighbours tend to work late together, so it's lit by twos.
      const late = roll(floor * 67 + Math.floor(i / 2) * 13 + 5) < 0.36;
      const tone = Math.round(0x78 + 0x48 * roll(floor * 31 + i * 7));

      b.use(0x363636, late ? tone * 0x010101 : 0x0a0a0a);

      const [p, q] = [back[i - 1], back[i]];

      b.quad(
        from(p, -4, (low + high) / 2),
        from(p, -0.3, low),
        from(q, -0.3, low),
        from(q, -0.3, high),
        from(p, -0.3, high)
      );
    }
  }
}

/** A white blade the podium's height, with an arm swept out over the path. */
function fin(b: ModelBuilder, station: Station) {
  const [x, z] = station.at;
  const [outX, outZ] = station.out;
  const half = 0.05;

  const blade = new Elevation(
    b,
    [x - outZ * half, z + outX * half],
    [x + outZ * half, z - outX * half]
  );

  const wide = blade.length;

  const sweep: Span[] = [
    [0.3, 2.9],
    [0.42, 3.75],
    [0.85, ARM - 0.4],
    [2.2, ARM - 0.05],
    [2.2, ARM + 0.08],
  ];

  b.use(WHITE);
  blade.block([0, wide], [FOOT, PODIUM], 0.3, -0.15, "upright");

  for (let i = 1; i < sweep.length; i++) {
    const [[v, y], [w, up]] = [sweep[i - 1], sweep[i]];

    blade.face(
      [
        [0, y, v],
        [wide, y, v],
        [wide, up, w],
        [0, up, w],
      ],
      [0, v - w, up - y]
    );

    for (const u of [0, wide])
      blade.face(
        [
          [u, ARM + 0.15, 0.3],
          [u, y, v],
          [u, up, w],
        ],
        [u ? 1 : -1, 0, 0]
      );
  }

  blade.face(
    [
      [0, ARM + 0.15, 0.3],
      [wide, ARM + 0.15, 0.3],
      [wide, ARM + 0.08, 2.2],
      [0, ARM + 0.08, 2.2],
    ],
    [0, 1, 0]
  );
}

function podium(b: ModelBuilder, glass: PaneBuilder) {
  const fine = round(PANES);
  const coarse = round(52);

  for (const station of fine.slice(1)) fin(b, station);

  // The canopy's glass can hardly be seen, but the edge of it can.
  b.use(WHITE);
  hoop(
    b,
    coarse,
    [
      [2.2, ARM],
      [2.2, ARM + 0.1],
    ],
    [1, 0]
  );
  hoop(
    b,
    coarse,
    [
      [2.08, ARM],
      [2.2, ARM],
    ],
    [0, -1]
  );
  hoop(
    b,
    coarse,
    [
      [2.08, ARM + 0.1],
      [2.2, ARM + 0.1],
    ],
    [0, 1]
  );

  b.use(STONE);
  hoop(
    b,
    coarse,
    [
      [-0.25, FOOT],
      [-0.25, 1],
    ],
    [1, 0]
  );
  hoop(
    b,
    coarse,
    [
      [-1.2, 1],
      [-0.25, 1],
    ],
    [0, 1]
  );

  for (let i = 0; i < PANES; i++)
    glass.bay(fine[i], fine[i + 1], {
      bay: i,
      off: -1.2,
      foot: [1, 1],
      head: [PODIUM, PODIUM],
      sill: 1,
      rise: ARM - 1,
      lookAt: SHOP,
    });

  // Columns that lean together in pairs, between the glass and the fins.
  b.use(WHITE);
  b.sides = 6;
  const pairs = 17;

  for (let i = 0; i < pairs; i++)
    for (const side of [-1, 1]) {
      const foot = stationAt(((i + 0.5) / pairs) * ROUND + side * 0.5);
      const top = stationAt(((i + 0.5) / pairs) * ROUND + side * 2.6);
      b.cylinder(from(foot, -0.7, 0.9), from(top, -0.7, PODIUM), 0.24);
    }

  b.sides = 8;

  // Inside, a pale core with the lights on it, and the ceiling, which comes
  // out over the fins.
  const core = OUTLINE.flatMap(([x, z], i): Place[] =>
    i % 3 ? [] : [[x * 0.62, 2 + z * 0.62]]
  );

  b.use(PALE, 0x484848);
  sides(b, core, [FOOT, PODIUM]);
  b.use(0x707070, 0x1c1c1c);
  sheet(b, OUTLINE, 1, "up");
  b.use(0x8c8c8c, 0x303030);
  sheet(b, OUTLINE, PODIUM, "down");

  b.use(DARK);
  hoop(
    b,
    coarse,
    [
      [0.06, PODIUM],
      [0.06, FIRST],
    ],
    [1, 0]
  );
}

/** A closed curve with its corners rounded off, by a list of them. */
const rounded = (corners: readonly (readonly [Place, number])[], steps = 4) =>
  corners.flatMap(([corner, radius], i) => {
    const toward = (other: Place): Place => {
      const [dx, dz] = [other[0] - corner[0], other[1] - corner[1]];
      const k = radius / Math.hypot(dx, dz);

      return [corner[0] + dx * k, corner[1] + dz * k];
    };

    const p = toward(corners[(i + corners.length - 1) % corners.length][0]);
    const q = toward(corners[(i + 1) % corners.length][0]);

    return Array.from({ length: steps + 1 }, (_, j): Place => {
      const t = j / steps;
      const [r, s, w] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];

      return [
        p[0] * r + corner[0] * s + q[0] * w,
        p[1] * r + corner[1] * s + q[1] * w,
      ];
    });
  });

/** The plant's long round-ended well. */
const WELL = [
  ...Array.from({ length: 9 }, (_, i): Place => {
    const angle = Math.PI * (1.14 + i / 8);

    return [-4.6 + Math.cos(angle) * 4.7, -11.8 + Math.sin(angle) * 4.7];
  }),
  ...Array.from({ length: 9 }, (_, i): Place => {
    const angle = Math.PI * (0.14 + i / 8);

    return [-12.4 + Math.cos(angle) * 4.7, 5.8 + Math.sin(angle) * 4.7];
  }),
];

const TERRACE = rounded([
  [[10, 9.4], 2.4],
  [[19.6, 24.6], 2.6],
  [[15.4, 27], 2],
  [[4.8, 20.8], 2.4],
]);

function roof(b: ModelBuilder, glass: PaneBuilder) {
  const ring = round(52);

  // The edge, and the rail the window cleaners' cradle runs along over it.
  b.use(METAL);
  hoop(
    b,
    ring,
    [
      [0.06, EAVE],
      [0.06, 60],
    ],
    [1, 0]
  );
  hoop(
    b,
    ring,
    [
      [-0.9, 60],
      [0.06, 60],
    ],
    [0, 1]
  );
  b.use(WHITE);
  hoop(
    b,
    ring,
    [
      [-0.1, 60.45],
      [-0.1, 60.62],
    ],
    [1, 0]
  );
  hoop(
    b,
    ring,
    [
      [-0.28, 60.62],
      [-0.1, 60.62],
    ],
    [0, 1]
  );

  for (const station of round(26).slice(1))
    board(
      b,
      [station.at[0], station.at[1]],
      [
        station.at[0] - station.out[0] * 0.2,
        station.at[1] - station.out[1] * 0.2,
      ],
      [60, 60.45],
      0.08
    );

  b.use(METAL);
  hoop(
    b,
    ring,
    [
      [-0.9, 60],
      [-1.5, 60.7],
    ],
    [0.5, 1]
  );
  hoop(
    b,
    ring,
    [
      [-1.5, 60.7],
      [-3, ROOF],
    ],
    [0.3, 1]
  );

  const edge = ring.slice(1).map((station): Place => {
    const [x, , z] = from(station, -3, 0);

    return [x, z];
  });

  const places = [...edge, ...WELL, ...TERRACE];

  const triangles = ShapeUtils.triangulateShape(
    edge.map(([x, z]) => new Vector2(x, z)),
    [WELL, TERRACE].map((hole) => hole.map(([x, z]) => new Vector2(x, z)))
  );

  for (const triangle of triangles) {
    const [p, q, r] = triangle.map((i): Vec => [
      places[i][0],
      ROOF,
      places[i][1],
    ]);

    b.triangle([p[0], ROOF - 20, p[2]], p, q, r);
  }

  b.use(0x6a6a6a);
  sides(b, WELL, [58.8, ROOF], true);
  b.use(0x4c4c4c);
  sheet(b, WELL, 58.8, "up");

  plant(b);
  terrace(b, glass);
}

/** The chillers in the well, with their fans, and what's on the roof by it. */
function plant(b: ModelBuilder) {
  const [dx, dz] = [-0.41, 0.912];

  const spot = (along: number, across: number): Place => [
    -4.6 + dx * along + dz * across,
    -11.8 + dz * along - dx * across,
  ];

  const unit = ([l, r]: Span, [near, far]: Span, [low, high]: Span) =>
    block(
      b,
      [spot(l, near), spot(r, near), spot(r, far), spot(l, far)],
      [low, high]
    );

  for (const along of [-2.6, 3.4])
    for (const across of [-1.9, 1.9]) {
      b.use(0xa0a0a0);
      unit([along, along + 5], [across - 1.3, across + 1.3], [58.8, 60.9]);
      b.use(0x444444);

      for (let i = 0; i < 4; i++)
        for (const side of [-0.62, 0.62]) {
          const [x, z] = spot(along + 0.7 + i * 1.2, across + side);

          b.polygon(
            [x, 50, z],
            Array.from({ length: 6 }, (_, k): Vec => [
              x + Math.cos((k * Math.PI) / 3) * 0.48,
              60.92,
              z + Math.sin((k * Math.PI) / 3) * 0.48,
            ])
          );
        }
    }

  b.use(0x8e8e8e);
  unit([9.4, 12.4], [-3, 3.2], [58.8, 60.7]);

  // The well's southern half has a flat dark roof over it.
  b.use(0x505050);
  sheet(
    b,
    [spot(12.6, -4.7), spot(12.6, 4.7), ...WELL.slice(9, 18)],
    60.4,
    "up"
  );

  b.use(0x7c7c7c);

  for (const [x, z, long] of [
    [-3.4, 2, 2.4],
    [-1.6, 5.4, 5],
    [0, 1.6, 2],
  ])
    block(
      b,
      [
        [x, z],
        [x + 1.2, z + 0.5],
        [x + 1.2 - long * 0.41, z + 0.5 + long * 0.9],
        [x - long * 0.41, z + long * 0.9],
      ],
      [ROOF, ROOF + 0.7]
    );
}

function terrace(b: ModelBuilder, glass: PaneBuilder) {
  b.use(0x3c3c3c, 0x3a3a3a);
  sides(b, TERRACE, [55.3, ROOF - 1.4], true);
  b.use(WHITE);
  sides(b, TERRACE, [ROOF - 1.4, ROOF], true);
  b.use(0x9a9a9a);
  sheet(b, TERRACE, 55.3, "up");

  // Planted seats and tables, from the drone.
  b.use(0x5c5c5c);

  for (const [x, z] of [
    [10, 15.4],
    [9.4, 19.4],
    [12.4, 19.6],
    [13.4, 22.6],
  ])
    block(
      b,
      Array.from({ length: 6 }, (_, i): Place => [
        x + Math.cos((i * Math.PI) / 3) * 0.9,
        z + Math.sin((i * Math.PI) / 3) * 0.9,
      ]),
      [55.3, 56]
    );

  TERRACE.forEach((p, i) => {
    const q = TERRACE[(i + 1) % TERRACE.length];
    const wide = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const out: Place = [(q[1] - p[1]) / wide, -(q[0] - p[0]) / wide];

    glass.bay(
      { at: p, out },
      { at: q, out },
      {
        bay: i,
        off: 0.1,
        foot: [ROOF, ROOF],
        head: [ROOF + 1, ROOF + 1],
        lookAt: RAIL,
      }
    );
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  storeys(b, glass);
  podium(b, glass);
  roof(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const whitmore1: Civic = {
  id: "whitmore-1",
  name: "1 Whitmore Street",
  osm: 1092889904,
  site: [1748933.3, 5428457.9, 1.8],
  instead: "building",
  create,
};
