import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The valve tower in Karori's lower reservoir, 1878, now in Zealandia: eight
// boarded walls with pointed louvres, a steep red roof with a kick at its
// eaves and a long finial, on a balcony that eight concrete brackets carry out
// of the water, and the footbridge to it from the dam.
//
// All of it is modelled. Its plan and heights are off the council's block and
// aerial photos of 2022, its look off photos on Wikimedia Commons of 2019 and
// 2021 and two older ones on Panoramio, and Shellie Evans's in Heritage New
// Zealand's list.
//
// Guessed: the far side, which is drawn as the near one, and how the crane's
// arm on the south-west side is held. The valve gear on the dam isn't here.

const CREAM = 0xb4b4b4;
const JOINT = 0x8a8a8a;
const TRIM = 0x545454;
const ROOF = 0x626262;
const EAVES = 0x565656;
const LOUVRE = 0x4c4c4c;
const BEHIND = 0x3a3a3a;
const CONCRETE = 0x868686;
const TIMBER = 0x7a7a7a;
const GAP = 0x646464;

const MIDDLE: Place = [-0.36, -0.41];

/** The way the bridge goes, as an angle from east round to south. */
const BRIDGE = (29.7 * Math.PI) / 180;
const EIGHTH = Math.PI / 4;

const DECK = 1.85;
const WALL = 1.816;
const TOP = 5.25;
const EDGE = 2.7;

const RAIL = 1.02;

const spot = (angle: number, radius: number): Place => [
  MIDDLE[0] + Math.cos(angle) * radius,
  MIDDLE[1] + Math.sin(angle) * radius,
];

const up = ([x, z]: Place, y: number): Vec => [x, y, z];

/** A corner of an octagon with a side square to the bridge. */
const corner = (i: number, radius: number) =>
  spot(BRIDGE + (i - 0.5) * EIGHTH, radius);

const octagon = (radius: number, y: number) =>
  Array.from({ length: 8 }, (_, i) => up(corner(i, radius), y));

/** One of its sides: 0 is the bridge's, and they go round clockwise. */
const side = (b: ModelBuilder, i: number, radius: number) =>
  new Elevation(b, corner(i + 1, radius), corner(i, radius));

/** Along the bridge from the tower's middle, and over to its right. */
const onBridge = (along: number, over: number, y: number): Vec => [
  MIDDLE[0] + Math.cos(BRIDGE) * along - Math.sin(BRIDGE) * over,
  y,
  MIDDLE[1] + Math.sin(BRIDGE) * along + Math.cos(BRIDGE) * over,
];

const plan = ([x, , z]: Vec): Place => [x, z];

/** A square post. */
function post(b: ModelBuilder, [x, z]: Place, [low, high]: Span, half: number) {
  const [c, s] = [Math.cos(BRIDGE) * half, Math.sin(BRIDGE) * half];

  b.loft(
    [low, high].map((y): Vec[] => [
      [x + c - s, y, z + s + c],
      [x - c - s, y, z - s + c],
      [x - c + s, y, z - s - c],
      [x + c + s, y, z + s - c],
    ])
  );
}

/** A length of balustrade: slats that widen into pointed heads, seen from both sides. */
function balustrade(b: ModelBuilder, from: Place, to: Place) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const slats = Math.max(1, Math.round(long / 0.235));
  const every = long / slats;

  for (const [p, q] of [
    [from, to],
    [to, from],
  ]) {
    const e = new Elevation(b, p, q);
    b.use(CREAM);
    strip(e, [0, long], [DECK + 0.06, DECK + 0.2], 0.012);
    strip(e, [0, long], [DECK + 0.82, DECK + RAIL], 0.012);

    for (let i = 0; i <= slats; i++) {
      const u = i * every;
      const [l, r] = [i ? u - 0.05 : 0, i < slats ? u + 0.05 : long];
      strip(e, [l, r], [DECK + 0.2, DECK + 0.68], 0.012);
      e.face(
        [
          [l, DECK + 0.68, 0.012],
          [r, DECK + 0.68, 0.012],
          [i < slats ? u + every / 2 : long, DECK + 0.82, 0.012],
          [i ? u - every / 2 : 0, DECK + 0.82, 0.012],
        ],
        [0, 0, 1]
      );
    }

    b.use(TRIM);
    e.block([0, long], [DECK + RAIL, DECK + RAIL + 0.05], 0.055);
  }
}

/** Half a pointed opening's width at a height. */
function reach(opening: Opening, y: number) {
  const line = head(opening);
  const middle = (opening.u[0] + opening.u[1]) / 2;

  if (y <= line[0][1]) return middle - opening.u[0];

  for (let i = 1; i < line.length; i++) {
    const [[u, low], [w, high]] = [line[i - 1], line[i]];

    if (y <= high) return middle - (u + ((w - u) * (y - low)) / (high - low));
  }

  return 0;
}

/** Slats in a pointed opening, each leaning out over the next. */
function louvres(e: Elevation, opening: Opening) {
  const { b } = e;
  const [sill, top] = opening.y;
  const middle = (opening.u[0] + opening.u[1]) / 2;
  const outline = head(opening);

  b.use(BEHIND);
  e.face(
    [
      [opening.u[1], sill, -0.05],
      ...outline.toReversed().map(([u, y]): Vec => [u, y, -0.05]),
      [opening.u[0], sill, -0.05],
    ],
    [0, 0, 1]
  );
  b.use(LOUVRE);

  const every = 0.115;

  for (let y = sill; y < top - 0.1; y += every) {
    const [low, high] = [y + 0.01, Math.min(y + every * 0.8, top - 0.02)];
    const [wide, narrow] = [reach(opening, low), reach(opening, high)];
    e.face(
      [
        [middle - wide, low, -0.005],
        [middle + wide, low, -0.005],
        [middle + narrow, high, -0.045],
        [middle - narrow, high, -0.045],
      ],
      [0, 0, 1]
    );
  }
}

/** The boards' shadows, either side of what's in the wall. */
function boards(e: Elevation, clear: Opening) {
  e.b.use(JOINT);

  for (let y = DECK + 0.2; y < TOP; y += 0.21) {
    const line: Span = [y - 0.008, y + 0.008];

    if (y > clear.y[0] - 0.03 && y < clear.y[1]) {
      strip(e, [0.08, clear.u[0]], line, 0.004);
      strip(e, [clear.u[1], e.length - 0.08], line, 0.004);
    } else strip(e, [0.08, e.length - 0.08], line, 0.004);
  }
}

function walls(b: ModelBuilder) {
  for (let i = 0; i < 8; i++) {
    const e = side(b, i, WALL);
    const middle = e.length / 2;

    const pointed = (
      half: number,
      [low, high]: Span,
      rise: number
    ): Opening => ({
      u: [middle - half, middle + half],
      y: [low, high],
      rise,
      pointed: true,
    });

    const door: Opening = {
      u: [middle - 0.38, middle + 0.38],
      y: [DECK, DECK + 2.02],
    };

    const window =
      i === 0
        ? pointed(0.3, [DECK + 2.16, 4.6], 0.5)
        : pointed(0.29, [2.6, 4.6], 0.52);

    b.use(CREAM);
    e.skin([0, e.length], [DECK, TOP], 0, i ? [window] : [door, window], -0.05);
    louvres(e, window);

    const wide = 0.085;
    boards(e, {
      u: [window.u[0] - wide, window.u[1] + wide],
      y: [i ? window.y[0] : DECK, 4.7],
    });
    b.use(TRIM);
    e.surround(window, wide, 0.035);

    if (i)
      e.block(
        [window.u[0] - 0.11, window.u[1] + 0.11],
        [window.y[0] - 0.07, window.y[0]],
        0.06
      );
    else {
      const [l, r] = door.u;
      e.block([l - 0.09, l], [DECK, door.y[1]], 0.04, 0, "upright");
      e.block([r, r + 0.09], [DECK, door.y[1]], 0.04, 0, "upright");
      e.block([l - 0.14, r + 0.14], [door.y[1], door.y[1] + 0.13], 0.07);

      // The door stands open on the dark inside.
      b.use(BEHIND);
      strip(e, door.u, door.y, -0.05);
    }

    b.use(TRIM);
    e.block([0, 0.07], [DECK, TOP], 0.02, 0, "upright");
    e.block([e.length - 0.07, e.length], [DECK, TOP], 0.02, 0, "upright");
    b.use(0x8a8a8a, 0x5a5a5a);
    e.block([middle - 0.09, middle + 0.09], [4.92, 5.01], 0.05);
  }
}

/** The roof's corners at a height, over the kick in its eaves. */
const KICK = 6.1;
const PEAK = 9.65;

const slope = (y: number) =>
  1.66 - ((y - KICK) * (1.66 - 0.17)) / (PEAK - KICK);

function roof(b: ModelBuilder) {
  b.use(TRIM);
  b.loft(
    [
      octagon(WALL, TOP - 0.03),
      octagon(1.99, TOP),
      octagon(1.99, TOP + 0.24),
      octagon(2.06, TOP + 0.29),
      octagon(2.3, TOP + 0.43),
      octagon(2.36, TOP + 0.45),
      octagon(2.36, TOP + 0.5),
    ],
    { caps: false }
  );
  b.use(EAVES);
  b.loft([octagon(2.36, TOP + 0.5), octagon(1.66, KICK)], { caps: false });
  b.use(ROOF);
  b.loft([octagon(1.66, KICK), octagon(0.17, PEAK)], { caps: false });

  // Rolls on the hips, one paler where it's in the light.
  b.sides = 4;
  b.use(0x747474);

  for (let i = 0; i < 8; i++) {
    b.cylinder(up(corner(i, 1.67), KICK), up(corner(i, 0.18), PEAK), 0.032);
    b.cylinder(
      up(corner(i, 2.35), TOP + 0.51),
      up(corner(i, 1.67), KICK),
      0.028
    );
  }

  b.sides = 8;

  // Pointed louvres on every other side.
  const across = Math.cos(EIGHTH / 2);
  const [low, high] = [6.82, 7.95];

  for (let i = 0; i < 8; i += 2) {
    const e = side(b, i, WALL);
    const middle = e.length / 2;
    const at = (y: number) => (slope(y) - WALL) * across;
    const front = at(low) + 0.03;
    const half = 0.4;

    for (const way of [-1, 1]) {
      b.use(ROOF);
      e.face(
        [
          [middle + way * (half + 0.03), low - 0.05, front + 0.07],
          [middle, high, front + 0.07],
          [middle, high, at(high) - 0.02],
          [middle + way * (half + 0.03), low - 0.05, at(low) - 0.04],
        ],
        [way, 0.4, 0]
      );
      // The boards along its edges.
      b.use(TRIM);
      e.face(
        [
          [middle + way * (half + 0.03), low - 0.05, front + 0.07],
          [middle, high, front + 0.07],
          [middle, high - 0.2, front + 0.07],
          [middle + way * (half - 0.05), low - 0.05, front + 0.07],
        ],
        [0, 0, 1]
      );
    }

    b.use(BEHIND);
    e.face(
      [
        [middle - half, low - 0.03, front],
        [middle + half, low - 0.03, front],
        [middle, high - 0.05, front],
      ],
      [0, 0, 1]
    );
    b.use(LOUVRE);

    for (let y = low; y < high - 0.25; y += 0.115) {
      const wide = (level: number) =>
        (half * (high - 0.05 - level)) / (high - low);

      e.face(
        [
          [middle - wide(y), y, front + 0.045],
          [middle + wide(y), y, front + 0.045],
          [middle + wide(y + 0.09), y + 0.09, front + 0.006],
          [middle - wide(y + 0.09), y + 0.09, front + 0.006],
        ],
        [0, 0, 1]
      );
    }
  }

  // The finial.
  b.use(CREAM);
  b.loft(
    [
      [9.6, 0.18],
      [9.86, 0.17],
      [9.88, 0.15],
      [10.1, 0.18],
      [10.32, 0.1],
      [10.35, 0.14],
      [10.4, 0.14],
      [10.43, 0.09],
      [10.62, 0.07],
      [10.65, 0.1],
      [10.7, 0.1],
      [10.72, 0.035],
      [11.7, 0.03],
      [11.71, 0.045],
      [11.76, 0.045],
      [11.78, 0.02],
      [12.7, 0.014],
    ].map(([y, radius]) =>
      Array.from({ length: 6 }, (_, i) =>
        up(spot(i * (Math.PI / 3), radius), y)
      )
    )
  );
}

/** What it stands on: a shaft in the water, its brackets and the balcony. */
function stand(b: ModelBuilder) {
  const round = (radius: number, y: number) =>
    Array.from({ length: 16 }, (_, i) =>
      up(spot((i / 16) * Math.PI * 2, radius), y)
    );

  b.use(CONCRETE);
  b.loft([round(1.5, -3), round(1.5, DECK - 0.1)], { caps: false });

  // Out from the shaft and up, with a scroll at the end.
  const bracket: Span[] = [
    [1.4, 1.66],
    [1.4, 0],
    [2.1, 0.28],
    [2.32, 0.42],
    [2.4, 0.62],
    [2.56, 0.66],
    [2.64, 0.82],
    [2.6, 1],
    [2.46, 1.08],
    [2.46, 1.2],
    [2.62, 1.3],
    [2.62, 1.66],
  ];

  for (let i = 0; i < 8; i++) {
    const angle = BRIDGE + (i - 0.5) * EIGHTH;
    const half = 0.21;

    const at = ([radius, y]: Span, over: number): Vec => {
      const [x, z] = spot(angle, radius);

      return [x - Math.sin(angle) * over, y, z + Math.cos(angle) * over];
    };

    const inside = at([2, 1], 0);

    for (const over of [-half, half])
      b.polygon(
        inside,
        bracket.map((p) => at(p, over))
      );

    for (let k = 2; k < bracket.length; k++) {
      const [p, q] = [bracket[k - 1], bracket[k]];
      const [out, rise] = [q[0] - p[0], q[1] - p[1]];

      // Away from each length of its edge.
      const within: Span = [(p[0] + q[0]) / 2 - rise, (p[1] + q[1]) / 2 + out];

      b.quad(
        at(within, 0),
        at(p, -half),
        at(p, half),
        at(q, half),
        at(q, -half)
      );
    }
  }

  b.use(TRIM);
  b.loft([octagon(EDGE - 0.02, 1.66), octagon(EDGE - 0.02, 1.73)]);
  b.use(TIMBER);
  b.loft([octagon(EDGE + 0.08, 1.74), octagon(EDGE + 0.08, DECK)]);

  for (let i = 0; i < 8; i++) {
    const [p, q] = [corner(i, EDGE), corner(i + 1, EDGE)];
    b.use(TRIM);
    post(b, p, [1.66, DECK + RAIL + 0.06], 0.05);

    if (i) balustrade(b, p, q);
  }
}

const HALF = 0.88;
const SHORE = 19.8;

/** The bridge, from a gap in the balcony to two posts on the dam. */
function bridge(b: ModelBuilder) {
  const start = EDGE * Math.cos(EIGHTH / 2);

  const beam = ([from, to]: Span, [l, r]: Span, [low, high]: Span) =>
    b.loft(
      [from, to].map((along): Vec[] => [
        onBridge(along, l, low),
        onBridge(along, r, low),
        onBridge(along, r, high),
        onBridge(along, l, high),
      ])
    );

  b.use(TIMBER);
  beam([start, SHORE], [-HALF, HALF], [DECK - 0.08, DECK - 0.004]);
  b.use(GAP);

  for (let along = start + 0.3; along < SHORE; along += 0.3)
    b.polygon(onBridge(along, 0, -20), [
      onBridge(along - 0.012, -HALF, DECK),
      onBridge(along + 0.012, -HALF, DECK),
      onBridge(along + 0.012, HALF, DECK),
      onBridge(along - 0.012, HALF, DECK),
    ]);

  const bays = 8;

  for (const way of [-1, 1]) {
    const over = way * 0.78;
    b.use(ROOF);
    beam([start, SHORE], [over - 0.05, over + 0.05], [1.44, DECK - 0.08]);

    // Rods slung under it, off two posts.
    b.use(TRIM);
    b.sides = 4;

    const line: Span[] = [
      [start + 0.3, 1.5],
      [8.2, 0.95],
      [14, 0.95],
      [SHORE - 0.4, 1.5],
    ];

    for (let i = 1; i < line.length; i++)
      b.cylinder(
        onBridge(line[i - 1][0], over, line[i - 1][1]),
        onBridge(line[i][0], over, line[i][1]),
        0.02
      );

    for (const [along, y] of line.slice(1, -1))
      b.cylinder(onBridge(along, over, y), onBridge(along, over, 1.46), 0.045);

    b.sides = 8;

    for (let i = 0; i < bays; i++) {
      const at = (k: number) =>
        plan(
          onBridge(start + ((SHORE - 0.15 - start) * k) / bays, way * HALF, 0)
        );

      balustrade(b, at(i), at(i + 1));
      b.use(TRIM);
      post(b, at(i), [1.5, DECK + RAIL + 0.06], 0.045);
    }

    // The posts at the dam, each with a cap and a ball.
    const gate = plan(onBridge(SHORE, way * (HALF + 0.1), 0));
    b.use(TRIM);
    post(b, gate, [0.8, DECK + 1.3], 0.14);
    post(b, gate, [DECK + 1.3, DECK + 1.37], 0.2);
    post(b, gate, [DECK + 1.37, DECK + 1.44], 0.13);
    b.loft(
      [0.06, 0.13, 0.16, 0.13, 0.05].map((radius, i) =>
        Array.from({ length: 8 }, (_, k): Vec => {
          const angle = (k / 4) * Math.PI;

          return [
            gate[0] + Math.cos(angle) * radius,
            DECK + 1.44 + i * 0.075,
            gate[1] + Math.sin(angle) * radius,
          ];
        })
      )
    );
  }

  // What's left of the balcony's edge either side of it.
  for (const way of [-1, 1]) {
    const [p, q] = [HALF * way, EDGE * Math.sin(EIGHTH / 2) * way].map((over) =>
      plan(onBridge(start, over, 0))
    );

    for (const [from, to] of [
      [p, q],
      [q, p],
    ]) {
      const e = new Elevation(b, from, to);
      b.use(CREAM);
      strip(e, [0, e.length], [DECK + 0.06, DECK + RAIL], 0.012);
      b.use(TRIM);
      e.block([0, e.length], [DECK + RAIL, DECK + RAIL + 0.05], 0.055);
    }
  }
}

/** The arm that lifts things out of the water, on the south-west side. */
function crane(b: ModelBuilder) {
  const angle = BRIDGE + Math.PI / 2;
  const at = (radius: number, y: number) => up(spot(angle, radius), y);

  b.use(TRIM);
  b.sides = 4;
  b.cylinder(at(1.6, 5.42), at(3.1, 5.42), 0.07);
  b.cylinder(at(3.02, 5.36), at(1.9, DECK), 0.03);
  b.cylinder(at(2.98, 5.36), at(1.72, 4.7), 0.025);
  b.use(0x747474);
  b.cylinder(at(3.05, 5.4), at(2.74, DECK + 0.2), 0.015);
  b.sides = 8;
}

function create() {
  const b = new ModelBuilder();

  stand(b);
  bridge(b);
  walls(b);
  roof(b);
  crane(b);

  return { solid: b.build() };
}

export const valveTower: Civic = {
  id: "valve-tower",
  name: "Karori Reservoir Valve Tower",
  osm: 643208247,
  site: [1746752.3, 5427445, 141.1],
  instead: "building",
  create,
};
