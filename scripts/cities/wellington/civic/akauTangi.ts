import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { along, flat, type Place, sub, unit } from "./plan";
import { board, type Look, PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";

// Ākau Tangi Sport Centre, Kilbirnie (Tennent Brown, 2011): an oval hall in
// overlapping concrete panels under a roof with a fat round edge. A timber
// drum and tall glass are at the way in, and there's glass and yellow panels
// facing Cobham Drive.
//
// Its outline, roof and heights are the council's 2022 model's. The panels'
// pitch and which way they lap, the drum, the piers and the glass are laid out
// by the architects' ground plan (ArchDaily, 2013) fitted over that, and look
// as they do in the photos with it: the way in, the panels close to and the
// front from Cobham Drive. Another from there on Wikimedia Commons (Turnagra,
// 2023) agrees.
//
// In life the drum and the yellow wall stand back under the roof behind their
// piers. The block is solid there, so they're on its face instead, and the
// drum bulges less than it does. The terrace's steps and benches are roughly
// where the aerial photo has them. The drum had ASB's name on it until 2022.
// There's no photo of what replaced it, so it has none here.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

const AKAU_TANGI = [1750823.3, 5424462.9, 3.8] as const;

/** Below the ground anywhere round it. */
const DOWN = -2.4;

const CONCRETE = 0xc0c0c0;
const PIER = 0xcccccc;
const PLATE = 0xe0e0e0;
const RIM = 0xdadada;
const SOFFIT = 0xd8d8d8;
const YELLOW = 0xe4e4e4;
const PALE = 0xb4b4b4;
const DARK = 0x3a3a3a;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const TINTED: Look = { tone: 0.05, day: 0.5, night: 0.12, mesh: 0 };
const CLEAR: Look = { tone: 0.1, day: 0.16, night: 0.08, mesh: 0 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The block's walls, left to right as they're seen from outside, and tops. */
const WALLS: [x: number, z: number, top: number][] = [
  [-11.4, 67.8, 10.8],
  [-3.3, 70.4, 10.5],
  [3.9, 72.3, 9.8],
  [10.4, 73.3, 9.4],
  [16.3, 73.8, 8.8],
  [21.2, 73.4, 8.1],
  [26.2, 71.2, 7.7],
  [28.9, 69.9, 6.8],
  [31.8, 67.1, 6.8],
  [34.4, 63.6, 6.5],
  [40.4, 48.5, 7],
  [44.3, 36.2, 6.9],
  [47.5, 22.4, 7],
  [49.4, 12.1, 7],
  [51, -2.5, 7.1],
  [51.4, -17.4, 7.5],
  [50.5, -24.8, 7.8],
  [48.3, -31.7, 8.2],
  [45.3, -37.4, 8.7],
  [40.6, -44.2, 9.4],
  [34.2, -51.8, 9.9],
  [27.4, -58.5, 10.5],
  [20, -64.1, 10.4],
  [10.8, -69.5, 10.1],
  [4.6, -72.6, 9.8],
  [-2.5, -75.2, 9.4],
  [-7.6, -76.8, 9],
  [-14.1, -78.2, 8.1],
  [-19.1, -79.1, 7.7],
  [-23.5, -78.8, 7.2],
  [-27.7, -77.6, 6.9],
  [-32.8, -74.6, 6.4],
  [-37.4, -69.8, 6.4],
  [-43.5, -57.4, 6.4],
  [-48.7, -44.8, 6.6],
  [-54.3, -27.5, 6.8],
  [-57.1, -15.4, 7.3],
  [-60, 1.4, 7.8],
  [-60.6, 12.7, 8.3],
  [-60, 18.2, 8.5],
  [-57.7, 25.5, 8.9],
  [-54.4, 32.3, 9.4],
  [-50.3, 38.2, 10.2],
  [-43.5, 46, 11],
  [-37.7, 51.6, 11.6],
  [-29.7, 57.9, 11.8],
  [-18.3, 64.7, 11.2],
];

/** The roof's edge outside them, the same way round, and its top. */
const EDGE: Vec[] = [
  [-12.3, 11.5, 70.1],
  [-4, 11, 72.8],
  [3.5, 10.5, 74.3],
  [10.1, 10, 75.7],
  [16.3, 9.4, 76.2],
  [21.7, 8.95, 75.25],
  [27, 8.55, 73.15],
  [30.3, 7.85, 71.5],
  [36.7, 7.2, 64.85],
  [42.7, 7.4, 49.3],
  [46.6, 7.5, 36.9],
  [49.9, 7.6, 22.9],
  [51.8, 7.6, 12.5],
  [53.5, 7.7, -2.3],
  [53.8, 8.1, -17.5],
  [52.9, 8.4, -25.4],
  [50.5, 8.8, -32.7],
  [47.4, 9.3, -38.7],
  [42.5, 10.1, -45.7],
  [36, 10.6, -53.5],
  [28.7, 11.1, -60],
  [21.3, 11.1, -66.2],
  [11.8, 10.9, -71.2],
  [5.3, 10.5, -74.4],
  [-1, 10.2, -76.8],
  [-7.1, 9.6, -78.7],
  [-13.8, 8.8, -80.1],
  [-19, 8.3, -81.1],
  [-23.9, 7.8, -80.9],
  [-28.7, 7.4, -79.8],
  [-34.3, 7, -76.5],
  [-39.4, 6.9, -71.2],
  [-45.7, 7, -58.4],
  [-51, 7.1, -45.7],
  [-56.6, 7.3, -28.1],
  [-59.5, 7.9, -15.9],
  [-62.4, 8.3, 1.1],
  [-63, 8.8, 12.8],
  [-62.4, 9.1, 18.7],
  [-60, 9.5, 26.5],
  [-56.5, 10, 33.5],
  [-52.2, 10.8, 39.7],
  [-45.3, 11.6, 47.7],
  [-39.2, 12.1, 53.5],
  [-31, 12.4, 59.9],
  [-19.4, 11.9, 66.9],
];

const lengths = WALLS.map(([x, z], i) => {
  const [nx, nz] = WALLS[(i + 1) % WALLS.length];

  return Math.hypot(nx - x, nz - z);
});

const ROUND = lengths.reduce((sum, length) => sum + length, 0);

/** The wall so far round, sunwise the other way: where, its way out and top. */
function wallAt(u: number): Station & { top: number } {
  let left = ((u % ROUND) + ROUND) % ROUND;
  let i = 0;

  while (left > lengths[i]) left -= lengths[i++];
  const [x, z, top] = WALLS[i];
  const [nx, nz, next] = WALLS[(i + 1) % WALLS.length];
  const t = left / lengths[i];
  const way = unit([nx - x, nz - z]);

  return {
    at: [mix(x, nx, t), mix(z, nz, t)],
    out: [-way[1], way[0]],
    top: mix(top, next, t),
  };
}

/** How far round the wall is nearest a place. */
function near([x, z]: Place) {
  let best = 0;
  let least = Infinity;
  let before = 0;

  WALLS.forEach(([ax, az], i) => {
    const [bx, bz] = WALLS[(i + 1) % WALLS.length];
    const [dx, dz] = [bx - ax, bz - az];
    const t = ((x - ax) * dx + (z - az) * dz) / lengths[i] ** 2;
    const k = Math.min(Math.max(t, 0), 1);
    const far = Math.hypot(x - ax - dx * k, z - az - dz * k);

    if (far < least) [least, best] = [far, before + k * lengths[i]];
    before += lengths[i];
  });

  return best;
}

const place = (u: number, off: number): Place => {
  const { at, out } = wallAt(u);

  return along(at, out, off);
};

const set = ([x, z]: Place, y: number): Vec => [x, y, z];

/** A face between two places, from `low` up to each end's height. */
function upright(
  b: ModelBuilder,
  p: Place,
  q: Place,
  low: number,
  highs: readonly [number, number]
) {
  // Left to right from outside, so what's behind is on the way round's right.
  const way = unit(sub(q, p));
  const behind: Place = [p[0] + way[1] * 9, p[1] - way[0] * 9];
  b.quad(
    set(behind, low),
    set(p, low),
    set(q, low),
    set(q, highs[1]),
    set(p, highs[0])
  );
}

/** A flat panel on the wall, `off` m out. */
function panel(
  b: ModelBuilder,
  [from, to]: readonly [number, number],
  [low, high]: readonly [number, number],
  off: number
) {
  upright(b, place(from, off), place(to, off), low, [high, high]);
}

/** A box standing out from the wall, from `near0` to `far` out. */
function block(
  b: ModelBuilder,
  [from, to]: readonly [number, number],
  [near0, far]: readonly [number, number],
  [low, high]: readonly [number, number]
) {
  const { at, out } = wallAt((from + to) / 2);
  const way: Place = [out[1], -out[0]];
  const half = (to - from) / 2;

  const corners = [
    [-half, near0],
    [half, near0],
    [half, far],
    [-half, far],
  ].map(([k, off]) => along(along(at, way, k), out, off));

  b.loft([low, high].map((y) => corners.map((p) => set(p, y))));
}

/** The roof's fat round edge, and what's under it. */
function roof(b: ModelBuilder) {
  // Through its corners in a smooth line.
  const ring: Vec[] = EDGE.flatMap((p, i) => {
    const [before, q, after] = [-1, 1, 2].map(
      (k) => EDGE[(i + k + EDGE.length) % EDGE.length]
    );

    const half = [0, 1, 2].map(
      (k) => (9 * (p[k] + q[k]) - before[k] - after[k]) / 16
    );

    return [p, [half[0], half[1], half[2]]];
  });

  const sections = ring.map(([x, y, z], i) => {
    const before = ring[(i + ring.length - 1) % ring.length];
    const after = ring[(i + 1) % ring.length];
    const way = unit([after[0] - before[0], after[2] - before[2]]);
    const out: Place = [-way[1], way[0]];

    const point = (off: number, up: number) =>
      set(along([x, z], out, off), y + up);

    // The block's eave hangs lower round the corner at the back.
    const dip =
      0.35 * Math.min(1, Math.max(0, 2 - Math.hypot(x - 33, z - 68) / 6));

    return {
      inside: point(-0.4, -0.35),
      edge: [
        point(-0.35, -0.03),
        point(-0.2, 0.1),
        point(0.1, 0.1),
        point(0.33, -0.06),
        point(0.42, -0.35),
        point(0.33, -0.7 - dip),
        point(0.1, -0.9 - dip),
      ],
      wall: (() => {
        const u = near([x, z]);

        return set(place(u, -0.05), wallAt(u).top - 0.04 - dip);
      })(),
    };
  });

  sections.forEach((a, i) => {
    const c = sections[(i + 1) % sections.length];
    b.use(RIM);

    for (let k = 1; k < a.edge.length; k++)
      b.quad(a.inside, a.edge[k - 1], c.edge[k - 1], c.edge[k], a.edge[k]);
    b.use(SOFFIT, 0x202020);
    const [p, q] = [a, c].map(({ edge }) => edge[edge.length - 1]);
    b.quad([p[0], 40, p[2]], p, q, c.wall, a.wall);
  });
}

/** A round lamp set in the soffit, seen from below. */
function lamp(b: ModelBuilder, u: number) {
  const [x, z] = place(u, 1.35);
  const y = wallAt(u).top - 0.14;
  b.use(LAMP_OFF, LAMP);
  b.polygon(
    [x, 40, z],
    Array.from({ length: 6 }, (_, i): Vec => {
      const angle = (i / 6) * 2 * Math.PI;

      return [x + 0.13 * Math.cos(angle), y, z + 0.13 * Math.sin(angle)];
    })
  );
}

/** How far apart the concrete panels are, and how far each stands out, m. */
const PITCH = 2.9;
const LAP = 0.85;

/**
 * Concrete panels, each set at a slant so that one end stands clear of the
 * next: the right one as it's seen from outside, or the left.
 */
function panels(b: ModelBuilder, from: number, to: number, right = true) {
  const count = Math.round((to - from) / PITCH);

  for (let i = 0; i < count; i++) {
    const [u, v] = [i, i + 1].map((k) => mix(from, to, k / count));

    const [p, q] = right
      ? [place(u, 0.05), place(v - 0.02, LAP)]
      : [place(u + 0.02, LAP), place(v, 0.05)];

    const tops = [wallAt(u).top, wallAt(v).top] as const;
    const end = right ? v : u;
    const [clear, foot] = [right ? q : p, place(end, 0.01)];
    const high = wallAt(end).top;
    b.use(CONCRETE);
    upright(b, p, q, DOWN, tops);

    if (right) upright(b, clear, foot, DOWN, [high, high]);
    else upright(b, foot, clear, DOWN, [high, high]);

    // The pale plate down that end's edge.
    const way = unit(sub(q, p));
    const out: Place = [-way[1], way[0]];
    const back = right ? -0.24 : 0;
    const edge = along(clear, out, 0.02);
    b.use(PLATE);
    upright(
      b,
      along(edge, way, back),
      along(edge, way, back + 0.24),
      0.6,
      [2.9, 2.9]
    );

    if (i % 2) lamp(b, (u + v) / 2);
  }
}

/** Glass from the ground to the soffit, over what the block has there. */
function glazed(
  b: ModelBuilder,
  glass: PaneBuilder,
  [from, to]: readonly [number, number],
  /** Where the bake's hole in it stops, up and down. */
  hole: readonly [number, number] | null,
  bay: number
) {
  const count = Math.max(2, Math.round((to - from) / 1.75));
  const tops = [wallAt(from).top, wallAt(to).top] as const;
  const [p, q] = [place(from, 0.03), place(to, 0.03)];
  b.use(DARK, 0x868686);
  upright(b, p, q, hole ? hole[1] : 5, tops);
  b.use(DARK, 0x545454);
  upright(b, p, q, DOWN, hole ? [hole[0], hole[0]] : [5, 5]);

  for (let i = 0; i < count; i++) {
    const [l, r] = [i, i + 1].map((k) => mix(from, to, k / count));
    glass.bay(wallAt(l + 1e-3), wallAt(r - 1e-3), {
      bay: bay + i,
      off: 0.09,
      foot: [-0.6, -0.6],
      head: [wallAt(l).top - 0.05, wallAt(r).top - 0.05],
      sill: 0.2,
      rise: 1.25,
      lookAt: TINTED,
    });
  }
}

/** A pier from the wall out under the roof. */
function pier(b: ModelBuilder, at: Place, out0 = 0, out1 = 1.75) {
  const u = near(at);
  b.use(PIER);
  block(b, [u - 0.22, u + 0.22], [out0, out1], [DOWN, wallAt(u).top - 0.02]);
  b.use(PLATE);
  block(b, [u - 0.23, u + 0.23], [out1 - 0.24, out1 + 0.02], [0.6, 2.9]);
}

/** Where the drum starts and ends on the wall, and how far it bulges. */
const DRUM = [near([-40.7, 48.7]), near([-29, 58.35])] as const;
const BULGE = 1.05;

/** The way in, at the south-west. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  // The café's glass, and the hall's the other side of the drum: from one
  // pier to the next, with the heads of the holes the bake made there.
  const bays: [Place, Place, number][] = [
    [[-50.5, 37.9], [-48.65, 40.1], 8.6],
    [[-48.65, 40.1], [-45.4, 43.85], 8.9],
    [[-45.4, 43.85], [-42.3, 47.2], 9.2],
    [[-25.9, 60.15], [-22.1, 62.45], 9.5],
    [[-22.1, 62.45], [-18.45, 64.6], 9.4],
    [[-18.45, 64.6], [-15.4, 66], 9.2],
    [[-15.4, 66], [-12.8, 67.15], 9],
  ];

  bays.forEach(([p, q, head], i) => {
    const [from, to] = [near(p) + 0.2, near(q) - 0.2];
    glazed(b, glass, [from, to], [0.72, head], i * 10);
    lamp(b, (from + to) / 2);

    if (i !== 3) pier(b, p);

    if (i === 2 || i === 6) pier(b, q);
  });

  // The glass either side of the drum, the taller part of it unlit.
  const [first, last] = [near([-42.3, 47.2]) + 0.2, near([-25.9, 60.15])];
  glazed(b, glass, [first, DRUM[0] + 0.3], null, 80);
  glazed(b, glass, [DRUM[1] - 0.3, last], null, 90);
  pier(b, [-25.9, 60.15]);

  // The drum: timber in bands, no two next to each other alike.
  const STEPS = 14;
  const across = (k: number) => mix(DRUM[0], DRUM[1], k / STEPS);

  const bulge = (k: number) =>
    0.1 + BULGE * Math.sqrt(Math.max(1 - (2 * (k / STEPS) - 1) ** 2, 0));

  const round = Array.from({ length: STEPS + 1 }, (_, k) =>
    place(across(k), bulge(k))
  );

  const BAND = 0.86;
  const tones = [0x7c7c7c, 0x686868, 0x868686, 0x6e6e6e, 0x808080];

  for (let k = 0; k < STEPS; k++) {
    const top = Math.min(wallAt(across(k)).top, wallAt(across(k + 1)).top);

    for (let row = 0; row < 14; row++) {
      const low = row ? row * BAND - 0.4 : DOWN;
      const high = Math.min((row + 1) * BAND - 0.4, top);

      if (high <= low) continue;
      b.use(tones[(row * 3) % 5]);
      upright(b, round[k], round[k + 1], low, [high, high]);
    }
  }

  // Its few narrow windows.
  b.use(DARK, 0xa8a8a8);

  for (const [k, low, high] of [
    [4, 1.75, 2.15],
    [7, 1.75, 2.15],
    [3, 5, 5.45],
    [7, 5, 5.45],
    [10, 5, 5.45],
  ]) {
    const [p, q] = [round[k], round[k + 1]];
    const way = unit(sub(q, p));
    const out: Place = [-way[1] * 0.03, way[0] * 0.03];
    const [l, r] = [along(p, out, 1), along(q, out, 1)];
    upright(b, l, r, low, [high, high]);
  }

  // The piers in front of it, under the roof's edge.
  for (const at of [
    [-35.3, 53.5],
    [-29.2, 58.2],
  ] as const)
    pier(b, at, 1.2, 2.2);

  // The lobby at its side: a white flat roof on glass.
  const [l, r] = [DRUM[1] - 3.2, last - 0.25];
  b.use(PLATE);
  block(b, [l, r], [0.1, 1.95], [3.7, 4.3]);
  b.use(SOFFIT, 0xb0b0b0);
  const under = [place(l, 0.2), place(r, 0.2), place(r, 1.85), place(l, 1.85)];
  flat(b, under, 3.68, false);

  const front = Array.from({ length: 5 }, (_, i) => wallAt(mix(l, r, i / 4)));

  for (let i = 0; i < 4; i++)
    glass.bay(front[i], front[i + 1], {
      bay: 100 + i,
      off: 1.8,
      foot: [-0.4, -0.4],
      head: [3.7, 3.7],
      lookAt: CLEAR,
    });
}

/** The terrace the way in is on: its wall, bike stands, steps and benches. */
function terrace(b: ModelBuilder) {
  const line: Place[] = [
    [-37.3, 59.3],
    [-31.6, 63.4],
    [-20.4, 69.9],
    [-12.6, 73.2],
  ];

  const level = -0.04;
  b.use(0x9c9c9c);

  // Paving, back to the walls.
  line.slice(1).forEach((q, i) => {
    const p = line[i];
    const [back, last] = [p, q].map((at) => place(near(at), -0.1));
    flat(b, [p, q, last, back], level);
  });
  b.use(PLATE);

  line
    .slice(1)
    .forEach((q, i) => board(b, line[i], q, [DOWN, level + 0.08], 0.3));

  // Steps down from its west end.
  const top: Place = place(near([-44.6, 45.2]), 2.6);
  const way = unit(sub(line[0], top));
  const out: Place = [-way[1], way[0]];
  b.use(PALE);

  const corner = place(near(line[0]), -0.1);
  const start = place(near(top), 0.9);
  flat(b, [top, line[0], corner, start], level);

  for (let i = 0; i < 5; i++) {
    const y = level - i * 0.17;
    const [p, q] = [along(top, out, i * 0.34), along(line[0], out, i * 0.34)];
    upright(b, p, q, y - 0.17, [y, y]);

    if (i < 4)
      flat(b, [p, q, along(q, out, 0.34), along(p, out, 0.34)], y - 0.17);
  }

  // Hoops for bikes along the wall.
  b.use(0x8a8a8a);
  const run = unit(sub(line[2], line[1]));
  const length = Math.hypot(...sub(line[2], line[1]));

  for (let u = 0.4; u < length; u += 1.05) {
    const foot = along(along(line[1], run, u), [run[1], -run[0]], 0.75);

    const arch = Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 6) * Math.PI;
      const side = 0.36 * Math.cos(angle);

      return [-0.04, 0.04].map((k) =>
        set(
          along(along(foot, [run[1], -run[0]], side), run, k),
          level + 0.95 * Math.sin(angle) ** 0.6
        )
      );
    });

    arch.slice(1).forEach(([p, q], i) => {
      b.quad(set(foot, 0.1), arch[i][0], arch[i][1], q, p);
    });
  }

  // Benches in front of it.
  b.use(DARK);

  for (const u of [1, 4.4, 7.8, 11.2]) {
    const middle = along(along(line[1], run, u), [-run[1], run[0]], 0.7);
    const ground = -1.2;
    board(
      b,
      middle,
      along(middle, run, 2.4),
      [ground + 0.4, ground + 0.5],
      0.5
    );

    for (const k of [0.15, 2.15])
      board(
        b,
        along(middle, run, k),
        along(middle, run, k + 0.1),
        [ground - 0.3, ground + 0.4],
        0.4
      );
  }
}

/** What faces Cobham Drive: yellow panels behind piers, glass and doors. */
function cobham(b: ModelBuilder, glass: PaneBuilder) {
  const [start, end] = [near([39.9, -45]), near([14.4, -67.4])];

  const piers = [
    [37.4, -48],
    [33, -53.2],
    [28.4, -57.6],
    [23.6, -61.4],
    [18.4, -65.1],
  ] as const;

  // Yellow all along, with the joints between its sheets.
  const count = Math.round((end - start) / 2.2);

  for (let i = 0; i < count; i++) {
    const [u, v] = [i, i + 1].map((k) => mix(start, end, k / count));
    const tops = [wallAt(u).top, wallAt(v).top] as const;
    b.use(YELLOW);
    upright(b, place(u, 0.05), place(v, 0.05), DOWN, tops);
    b.use(0x8a8a8a);
    panel(b, [v - 0.02, v + 0.02], [DOWN, tops[1]], 0.07);

    for (const y of [2.2, 4.6, 7.4]) panel(b, [u, v], [y, y + 0.04], 0.07);

    if (i % 2) lamp(b, (u + v) / 2);
  }

  for (const at of piers) pier(b, at, 0.6, 2);

  // Its windows, by how far along from the pier before.
  const at = piers.map(near);

  for (const [i, from, to, low, high] of [
    [0, -3, -1.4, 2, 4.2],
    [0, -3, -1.4, 4.7, 7.1],
    [1, -2, 1.3, 2, 4.2],
    [1, -2, 1.3, 4.7, 7.1],
    [2, -1.4, 2, 2.1, 4.3],
    [2, -1.4, 2, 4.9, 7.4],
    [3, -1.4, 2.4, 2.2, 3.1],
    [3, -1.4, 2.4, 5.5, 6.6],
  ]) {
    const span = [at[i] + from, at[i] + to] as const;
    b.use(DARK, i % 2 ? 0x747474 : 0x5a5a5a);
    panel(b, span, [low, high], 0.09);
    const panes = Math.round((to - from) / 1.1);

    for (let k = 0; k < panes; k++)
      glass.bay(
        wallAt(mix(span[0], span[1], k / panes)),
        wallAt(mix(span[0], span[1], (k + 1) / panes)),
        {
          bay: 200 + i * 10 + k,
          off: 0.13,
          foot: [low, low],
          head: [high, high],
          sill: low,
          rise: high - low,
          lookAt: TINTED,
        }
      );
  }

  // Two tall bays of glass, over the holes the bake made.
  const [first, second, third] = [
    near([14.2, -67.5]),
    near([10.8, -69.5]),
    near([7.3, -71.25]),
  ];

  glazed(b, glass, [first + 0.2, second - 0.2], [2.45, 7.65], 260);
  glazed(b, glass, [second + 0.2, third - 0.2], [0.72, 7.65], 270);

  // And two of panels, windows and a door between piers.
  const [fourth, fifth] = [third + 3.5, third + 7];

  for (const [i, from] of [third, fourth].entries()) {
    const [u, v] = [from + 0.2, from + 3.3];
    const tops = [wallAt(u).top, wallAt(v).top] as const;
    b.use(CONCRETE);
    upright(b, place(u, 0.04), place(v, 0.04), DOWN, tops);
    b.use(i ? YELLOW : PLATE);
    upright(b, place(u, 0.06), place(v, 0.06), 8, tops);
    b.use(i ? 0x5a5a5a : YELLOW);
    panel(b, [u, v - i * 0.4], i ? [2.7, 3.7] : [2.6, 4.5], 0.06);
    b.use(0x7e7e7e);

    if (i) panel(b, [u + 0.2, v - 0.5], [DOWN, 2.5], 0.06);
    b.use(DARK, 0x686868);
    panel(b, [u, v], [4.7, 7.95], 0.06);

    for (let k = 0; k < 2; k++)
      glass.bay(wallAt(mix(u, v, k / 2)), wallAt(mix(u, v, (k + 1) / 2)), {
        bay: 280 + i * 10 + k,
        off: 0.1,
        foot: [4.7, 4.7],
        head: [7.95, 7.95],
        sill: 4.7,
        rise: 1.09,
        lookAt: TINTED,
      });
  }

  for (const u of [first, second, third, fourth, fifth])
    pier(b, wallAt(u).at, 0, 1.3);

  // A white porch over the plant rooms' door, among the panels.
  const door = near([-7.6, -76.8]);
  b.use(PLATE);
  block(b, [door - 2.7, door + 2.7], [0.1, 1.7], [3.7, 4.2]);

  for (const u of [door - 2.55, door + 2.55])
    block(b, [u - 0.15, u + 0.15], [0.1, 1.7], [DOWN, 3.7]);
  b.use(0x5a5a5a);
  panel(b, [door - 2.4, door + 2.4], [DOWN, 3.7], 0.95);

  return { start, fifth };
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  roof(b);
  entrance(b, glass);
  terrace(b);
  const { start, fifth } = cobham(b, glass);

  // Panels round all the rest, which lap the other way towards the way in.
  const turn = near([-60.5, 11]);
  panels(b, near([-12.6, 67.3]) - ROUND, start);
  panels(b, fifth + 0.3, turn);
  panels(b, turn, near([-50.7, 37.6]), false);

  return { solid: b.build(), glass: glass.build() };
}

export const akauTangi: Civic = {
  id: "akau-tangi",
  name: "Ākau Tangi Sport Centre",
  osm: 190552728,
  site: AKAU_TANGI,
  create,
};
