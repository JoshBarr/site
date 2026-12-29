import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign, widthOf } from "./letters";
import { curve, type Table } from "./shapes";
import type { Civic } from "./types";

// Wellington's stadium, the Cake Tin. The council's block has the drum, the
// slot round it under the top band and the overlap by the walkway, all in one
// plain grey. This is its skin: silver sheet in 5 m panels, the dark slot, the
// louvres let into the panels, the shadow line at the foot, the sign and the
// lattice light towers, off the council's aerial photos (2022), and Alexander
// T. Carroll's from the hill (2010) and Panamitsu's from the rail yards (2026)
// on Wikimedia Commons.
//
// Guessed: the new sign. The photos of March 2026 have the old red letters
// coming down for Hnry's name, and none shows what went up. Here it's the name
// in the places the old one had in 2022, at its size.

const SILVER = 0xa4a4a4;
const PANEL = 0xa0a0a0;
const SLOT = 0x3a3a3a;
const LOUVRE = 0x424242;
const JOINT = 0x868686;
const SKIRT = 0x8c8c8c;
const STEEL = 0xb8b8b8;
const LAMPS = 0xc4c4c4;
const LETTERS = 0x5c5c5c;

/** The middle the wall's distance is measured from: x and z. */
const MIDDLE = [12, -28] as const;

// The wall goes once round and laps over itself by the walkway: degrees round
// from east by south, and how far out it is there, m. The top band stands out
// over the rest but for the first stretch, where it's all one wall.
const LOWER: Table = [
  [93.2, 127.7],
  [98, 128],
  [104, 128.5],
  [110, 128],
  [116, 127.2],
  [122, 125.9],
  [128, 124.3],
  [134, 122.2],
  [140, 119.6],
  [146, 116.8],
  [152, 113.5],
  [158, 110.2],
  [164, 107.1],
];

const ROUND: Table = [
  [170, 102.5],
  [176, 101.9],
  [182, 101.5],
  [188, 101.4],
  [194, 101.6],
  [200, 102.1],
  [206, 102.7],
  [212, 103.5],
  [218, 104.6],
  [224, 106.2],
  [230, 107.8],
  [236, 109.9],
  [242, 111.9],
  [248, 114.2],
  [254, 116.1],
  [260, 117.6],
  [266, 118.7],
  [272, 119.4],
  [278, 119.8],
  [284, 119.5],
  [290, 118.7],
  [296, 117.6],
  [302, 116],
  [308, 114],
  [314, 111.8],
  [320, 109.7],
  [326, 107.1],
  [332, 104.9],
  [338, 103.1],
  [344, 101.6],
  [350, 100.3],
  [356, 99.2],
  [362, 98.5],
  [368, 98],
  [374, 97.9],
  [380, 98],
  [386, 98.4],
  [392, 99.1],
  [398, 100],
  [404, 101.5],
  [410, 103],
  [416, 104.8],
  [422, 106.8],
  [428, 109],
  [434, 110.9],
  [440, 112.7],
  [446, 114],
];

/** How far the top band stands out over the wall below. */
const OVER = 2.45;

/** Clear of the block, whose walls are flat for 10 m at a time. */
const CLEAR = 0.28;

/** Where the glass lounge bulges out on the harbour side. */
const LOUNGE = [354, 389] as const;

const TOP = [17.9, 22.9] as const;
const BAND = [5, 16.2] as const;

/** Glass, the block's own, runs along under the panels here. */
const GLAZED = 10.6;

const lapped = curve(LOWER);
const ring = curve(ROUND);

type Reach = (angle: number) => number;

const place = (angle: number, reach: number, y: number): Vec => {
  const a = (angle * Math.PI) / 180;

  return [MIDDLE[0] + Math.cos(a) * reach, y, MIDDLE[1] + Math.sin(a) * reach];
};

/** Panels as near 5 m wide as will go in from one angle to another. */
function steps(from: number, to: number, reach: Reach) {
  const wide = ((to - from) * Math.PI * reach((from + to) / 2)) / 180;
  const n = Math.max(1, Math.round(wide / 5));

  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
}

/** A face on the wall, `out` m clear of it, seen from outside. */
function patch(
  b: ModelBuilder,
  reach: Reach,
  [from, to]: readonly [number, number],
  [low, high]: readonly [number, number],
  out: number
) {
  const p = reach(from) + out;
  const q = reach(to) + out;

  b.quad(
    [MIDDLE[0], (low + high) / 2, MIDDLE[1]],
    place(from, p, low),
    place(to, q, low),
    place(to, q, high),
    place(from, p, high)
  );
}

/** What closes the gap between a face and the wall, over or under it. */
function ledge(
  b: ModelBuilder,
  reach: Reach,
  [from, to]: readonly [number, number],
  y: number,
  out: number,
  way: 1 | -1
) {
  b.quad(
    [MIDDLE[0], y - way * 1000, MIDDLE[1]],
    place(from, reach(from) - 1, y),
    place(to, reach(to) - 1, y),
    place(to, reach(to) + out, y),
    place(from, reach(from) + out, y)
  );
}

/** A band of silver panels, with the joints between them. */
function clad(
  b: ModelBuilder,
  reach: Reach,
  angles: number[],
  span: readonly [number, number],
  out: number
) {
  for (let i = 1; i < angles.length; i++) {
    const own = [angles[i - 1], angles[i]] as const;
    b.use(i % 3 ? SILVER : PANEL);
    patch(b, reach, own, span, out);
    b.use(PANEL);
    ledge(b, reach, own, span[1], out, 1);
    ledge(b, reach, own, span[0], out, -1);
    b.use(JOINT);
    const joint = (0.05 / reach(own[0])) * (180 / Math.PI);
    patch(b, reach, [own[0] - joint, own[0] + joint], span, out + 0.02);
  }
}

/** Dark louvres in rows, each row half a step along from the one below. */
function louvres(
  b: ModelBuilder,
  reach: Reach,
  [from, to]: readonly [number, number],
  rows: readonly number[],
  out: number
) {
  b.use(LOUVRE);

  rows.forEach((y, row) => {
    const step = (13.5 / reach((from + to) / 2)) * (180 / Math.PI);
    const half = (1.25 / reach((from + to) / 2)) * (180 / Math.PI);

    for (
      let a = from + step * (row % 2 ? 0.75 : 0.25);
      a < to - half;
      a += step
    )
      patch(b, reach, [a - half, a + half], [y, y + 0.5], out + 0.03);
  });
}

function skin(b: ModelBuilder) {
  // The lapped wall has no slot. It's sheeted nearly to the ground by the
  // walkway, and then there's glass under it.
  const near = [6.6, 21.9] as const;
  clad(b, lapped, steps(93.2, 119, lapped), near, CLEAR + 0.12);
  const beyond = [12.5, 21.9] as const;
  clad(b, lapped, steps(119, 166.5, lapped), beyond, CLEAR + 0.12);

  const top: Reach = (angle) => ring(angle) + OVER;
  clad(b, top, steps(168, 452, ring), TOP, 0.12);
  louvres(b, top, [169, 451], [21.1], 0.12);

  const whole = [5.7, 10.6, 15.1];

  for (const [from, to, foot, rows] of [
    [168, LOUNGE[0], BAND[0], whole],
    [LOUNGE[1], 446, GLAZED, [15.1]],
    [446, 452, BAND[0], whole],
  ] as const) {
    clad(b, ring, steps(from, to, ring), [foot, BAND[1]], CLEAR);
    louvres(b, ring, [from, to], rows, CLEAR);
  }

  const angles = steps(168, 452, ring);

  for (let i = 1; i < angles.length; i++) {
    const own = [angles[i - 1], angles[i]] as const;
    b.use(SLOT);
    patch(b, ring, own, [BAND[1], TOP[0]], 0.15);

    if (own[1] > LOUNGE[0] && own[0] < LOUNGE[1]) continue;
    b.use(SKIRT);
    patch(b, ring, own, [2.8, 4.2], 0.05);
  }
}

/** The name round the wall, a letter at a time: its middle's at `angle`. */
function named(
  b: ModelBuilder,
  reach: Reach,
  angle: number,
  y: number,
  size: number
) {
  const text = "Hnry STADIUM";
  const degrees = (m: number) => (m / reach(angle)) * (180 / Math.PI);
  const wide = widthOf(text) * size;
  b.use(LETTERS, 0xb0b0b0);

  for (const [i, letter] of [...text].entries()) {
    if (letter === " ") continue;
    const end = widthOf(text.slice(0, i + 1)) * size;
    const own = widthOf(letter) * size;

    // Seen from outside, left is the way the angle grows.
    const [left, right] = [end - own, end].map((u) => {
      const a = angle + degrees(wide / 2 - u);

      return place(a, reach(a) + 0.6, y);
    });

    const long = Math.hypot(right[0] - left[0], right[2] - left[2]);

    sign(
      b,
      letter,
      left,
      [(right[0] - left[0]) / long, (right[2] - left[2]) / long],
      { size, weight: 0.2, depth: 0.3 }
    );
  }
}

/** Where each light tower's two legs stand and its lamps are: x and z. */
const TOWERS = [
  { foot: [-41, -124], lamps: [-33, -113.5] },
  { foot: [-73, 37], lamps: [-60.5, 30.6] },
  { foot: [63, 64], lamps: [54, 52] },
  { foot: [95, -97.5], lamps: [82, -90.5] },
] as const;

/** A lattice leg that tapers to both ends. */
function leg(b: ModelBuilder, from: Vec, to: Vec, across: readonly number[]) {
  const n = 9;
  const [sx, sz] = across;

  const ringAt = (i: number): Vec[] => {
    const t = i / n;
    const r = 0.35 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.05));

    const at = [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t);

    return [
      [at[0] + sx * r, at[1], at[2] + sz * r],
      [at[0] - sx * r, at[1], at[2] - sz * r],
      [at[0] - sz * r * 0.9, at[1] + 0.2, at[2] + sx * r * 0.9],
    ];
  };

  for (let i = 0; i < n; i++) {
    const [p, q] = [ringAt(i), ringAt(i + 1)];

    p.forEach((corner, k) => {
      b.cylinder(corner, q[k], 0.13);
      b.cylinder(corner, q[(k + 1) % 3], 0.07);
    });
  }
}

function tower(b: ModelBuilder, { foot, lamps }: (typeof TOWERS)[number]) {
  const [dx, dz] = [lamps[0] - foot[0], lamps[1] - foot[1]];
  const long = Math.hypot(dx, dz);
  const [nx, nz] = [dx / long, dz / long];
  const [sx, sz] = [-nz, nx];
  b.use(STEEL);
  b.sides = 3;

  for (const side of [-1, 1])
    leg(
      b,
      [foot[0] + sx * 3.4 * side, 21.6, foot[1] + sz * 3.4 * side],
      [lamps[0] + sx * 0.7 * side, 45, lamps[1] + sz * 0.7 * side],
      [sx, sz]
    );
  b.sides = 8;

  // Rows of lamps in a frame that leans out over the pitch.
  const at = (u: number, y: number, v: number): Vec => [
    lamps[0] + sx * u + nx * v,
    y,
    lamps[1] + sz * u + nz * v,
  ];

  const lean = (y: number) => (y - 42.5) * 0.18;

  for (const u of [-3, -1, 1, 3])
    b.cylinder(at(u, 42.4, 0.2 + lean(42.4)), at(u, 52, 0.2 + lean(52)), 0.1);

  for (let row = 0; row < 6; row++) {
    const y = 43 + row * 1.7;
    b.use(STEEL);
    b.cylinder(at(-3.2, y, 0.25 + lean(y)), at(3.2, y, 0.25 + lean(y)), 0.08);
    b.use(LAMPS);

    for (let k = 0; k < 6; k++) {
      const u = -2.75 + k * 1.1;

      b.quad(
        at(u, y + 0.5, -20),
        at(u - 0.4, y + 0.1, 0.5 + lean(y)),
        at(u + 0.4, y + 0.1, 0.5 + lean(y)),
        at(u + 0.4, y + 1, 0.75 + lean(y)),
        at(u - 0.4, y + 1, 0.75 + lean(y))
      );

      b.quad(
        at(u, y + 0.5, 20),
        at(u - 0.4, y + 0.1, 0.45 + lean(y)),
        at(u + 0.4, y + 0.1, 0.45 + lean(y)),
        at(u + 0.4, y + 1, 0.7 + lean(y)),
        at(u - 0.4, y + 1, 0.7 + lean(y))
      );
    }
  }
}

function create() {
  const b = new ModelBuilder();
  skin(b);
  const top: Reach = (angle) => ring(angle) + OVER;
  named(b, top, 266, 13.6, 4);
  named(b, lapped, 117, 14.6, 3.7);
  named(b, top, 430, 18.1, 3.3);

  for (const one of TOWERS) tower(b, one);

  return { solid: b.build() };
}

export const stadium: Civic = {
  id: "stadium",
  name: "Wellington Regional Stadium",
  osm: -2409904,
  site: [1749565.8, 5429367.6, 3.2],
  // The block's light towers, each a pair of plain posts with a slab on top.
  gone: TOWERS.map(({ foot, lamps }) => {
    const [dx, dz] = [lamps[0] - foot[0], lamps[1] - foot[1]];
    const long = Math.hypot(dx, dz);
    const [nx, nz] = [dx / long, dz / long];

    return {
      outline: (
        [
          [-3, -5.5],
          [-3, 5.5],
          [long + 5, 5.5],
          [long + 5, -5.5],
        ] as const
      ).map(
        ([u, v]) =>
          [foot[0] + nx * u - nz * v, foot[1] + nz * u + nx * v] as const
      ),
      high: 54,
    };
  }),
  create,
};
