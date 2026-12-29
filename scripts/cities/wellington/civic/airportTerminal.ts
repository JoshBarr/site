import { BufferAttribute, type BufferGeometry } from "three/webgpu";
import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Wellington Airport's main terminal, by CCM Architects (1999): a long roof
// that tips up over the apron, with a leaning wall of glass under it, and a
// canopy like a wing over the departures kerb on the other side.
//
// The roof, the canopy's top and where everything stands along the walls are
// the council's 2022 model and photos. The apron side is off CCM Architects'
// own photos of it from the air, from the ground and at dusk, and Commons'
// from the apron (2010s); the canopy and the way in off theirs after dark.
// The council's block has upright walls out at the edge of the roof, so those
// three are taken away and stand where they are in life, under it.
//
// Guessed: how far the glass leans, the room behind it, the wall at each end
// above the piers, and where along the kerb the three ways in are. The big
// letters that have hung on the apron side come and go, so they're left off.

type Spot = readonly [along: number, up: number, out: number];

/** The roof's corners over the apron, north and south. */
const NORTH_WEST: Place = [-57.15, -59];
const SOUTH_WEST: Place = [-66.95, 77.3];

/** The kerb side's wall, south and north. */
const SOUTH_EAST: Place = [12.04, 82.7];
const NORTH_EAST: Place = [21.83, -53.1];

// The apron side, across: how high and how far under the roof's edge.
const GROUND = -0.7;
const BAND: Span = [2.6, 4];
const SILL = 4;
const HEAD = 11;
const LOUVRE_TOP = 13.6;
const FOOT_IN = -6.6;
const HEAD_IN = -4.8;
const LOUVRE_IN = -4.1;
const FOLD: Span = [-1.6, 14.3];
const EDGE = 15.12;
const TOP = 15.34;

/** Posts along it: the first, and how far apart. */
const FIRST = 29.9;
const BAY = 8.365;

/** Where the glass starts and stops, against the piers. */
const START = 2;
const STOP = 134.9;

/** Its two gates' lobbies, and how high they are. */
const LOBBY_TOP = 7.9;

// Greys.
const WHITE = 0xe0e0e0;
const PANEL = 0xc8c8c8;
const JOINT = 0x6e6e6e;
const SOFFIT = 0xc0c0c0;
const FACET = 0xd4d4d4;
const LOUVRE = 0xa0a0a0;
const SHADE = 0x5c5c5c;
const CONCRETE = 0x9c9c9c;
const RAIL = 0x969696;
const FRAME = 0x3e3e3e;
const ROOFING = 0xa4a4a4;
const LAMP_OFF = 0x808080;
const LAMP = 0xffffff;

const CLEAR: Look = { tone: 0.05, day: 0.62, night: 0.14, mesh: 0 };
const DIM: Look = { tone: 0.05, day: 0.72, night: 0.24, mesh: 0 };

const post = (k: number) => FIRST + BAY * k;

/** The same each time, and different for each: 0 to 1. */
const roll = (n: number) => {
  const k = Math.imul((n * 2654435761) ^ (n << 13), 0x2c1b3c6d) >>> 0;

  return ((k ^ (k >>> 15)) >>> 0) / 4294967296;
};

/** How far out the leaning glass is, and the louvres over it. */
const lean = (y: number) =>
  y < HEAD
    ? FOOT_IN + ((HEAD_IN - FOOT_IN) * (y - SILL)) / (HEAD - SILL)
    : HEAD_IN + ((LOUVRE_IN - HEAD_IN) * (y - HEAD)) / (LOUVRE_TOP - HEAD);

/** The great roof's height, `v` m from its edge over the apron. */
const roofAt = (v: number) => 15.06 + v * 0.0675;

/** A strip along a wall from one [out, up] to another. */
function strip(
  e: Elevation,
  [l, r]: Span,
  [v, y]: Span,
  [w, z]: Span,
  facing: Spot
) {
  e.face(
    [
      [l, y, v],
      [r, y, v],
      [r, z, w],
      [l, z, w],
    ],
    facing
  );
}

/** Between the ground and the glass: concrete posts, shutters and low windows. */
function undercroft(b: ModelBuilder, e: Elevation) {
  const back = FOOT_IN - 0.7;

  b.use(0x505050);
  strip(e, [0, STOP + 1], [back, GROUND], [back, 0.2], [0, 0, 1]);

  // The bag hall, lit all night: some of it better than the rest.
  for (let i = 0; i < 48; i++) {
    const [l, r] = [i, i + 1].map((k) => ((STOP + 1) * k) / 48);
    const glow = 0x30 + Math.round(roll(i + 500) * 0x38);

    b.use(0x585858, glow * 0x010101);
    strip(e, [l, r], [back, 0.2], [back, 1.4], [0, 0, 1]);
  }

  b.use(SHADE);
  strip(e, [0, STOP + 1], [back + 0.1, 1.4], [back + 0.1, BAND[0]], [0, 0, 1]);
  b.use(0x3a3a3a);

  for (const y of [1.7, 2, 2.3])
    strip(
      e,
      [0, STOP + 1],
      [back + 0.12, y],
      [back + 0.12, y + 0.07],
      [0, 0, 1]
    );

  // Things standing about in it.
  for (let i = 0; i < 40; i++) {
    const u = 25 + roll(i + 3) * 106;
    b.use(0x4c4c4c, i % 3 ? 0x1c1c1c : 0x7c7c7c);
    e.face(
      [
        [u, 0.2, back + 0.03],
        [u + 1.2 + roll(i + 90), 0.2, back + 0.03],
        [u + 1.2 + roll(i + 90), 0.45 + roll(i + 40) * 0.6, back + 0.03],
        [u, 0.45 + roll(i + 40) * 0.6, back + 0.03],
      ],
      [0, 0, 1]
    );
  }

  b.use(FRAME);
  e.row([0, STOP], [0.2, 1.4], back + 0.05, BAY / 3, 0.09);
  b.use(CONCRETE);

  for (let k = -3; k <= 12; k++)
    e.block(
      [post(k) - 0.36, post(k) + 0.36],
      [GROUND, BAND[0]],
      FOOT_IN + 0.02,
      back,
      "upright"
    );
  e.block([133.6, STOP], [GROUND, BAND[0]], FOOT_IN + 0.02, back, "upright");
}

/** The white band, and the numbers of its gates. */
function band(b: ModelBuilder, e: Elevation) {
  const out = FOOT_IN + 0.12;
  // It's lit by the apron's lamps.
  b.use(WHITE, 0x3a3a3a);
  strip(e, [0, STOP + 0.4], [out, BAND[0]], [out, BAND[1]], [0, 0, 1]);
  b.use(PANEL);
  strip(e, [0, STOP + 0.4], [out - 1, BAND[0]], [out, BAND[0]], [0, -1, 0]);
  strip(e, [0, STOP + 0.4], [out, BAND[1]], [out - 0.4, BAND[1]], [0, 1, 0]);
  b.use(JOINT);
  strip(e, [24, STOP], [out + 0.01, 3.27], [out + 0.01, 3.3], [0, 0, 1]);

  for (let u = post(-1) + BAY / 3; u < STOP; u += BAY / 3)
    e.face(
      [
        [u, BAND[0], out + 0.01],
        [u + 0.04, BAND[0], out + 0.01],
        [u + 0.04, BAND[1], out + 0.01],
        [u, BAND[1], out + 0.01],
      ],
      [0, 0, 1]
    );

  for (const [text, u] of [
    ["20", post(2)],
    ["19", post(7)],
  ] as const) {
    b.use(0xe0e0e0, 0xd8d8d8);
    e.block([u - 0.95, u + 0.95], [2.62, 4.08], out + 0.4, out);
    b.use(0x3a3a3a);
    e.letters(text, [u, 2.86, out + 0.42], 0.98, { depth: 0.02, flat: true });
  }
}

/** The leaning wall: its glass is built upright, and leaned over after. */
function apronGlass(b: ModelBuilder, e: Elevation): BufferGeometry {
  const glass = new PaneBuilder();
  const at = [START];

  for (let k = -9; post(k / 3) < STOP - 0.4; k++) at.push(post(k / 3));
  at.push(STOP);

  const rise = (HEAD - SILL) / 6;

  for (let i = 1; i < at.length; i++) {
    const [p, q] = straight(
      e.place(at[i - 1], FOOT_IN),
      e.place(at[i], FOOT_IN),
      1
    );

    glass.bay(p, q, {
      bay: i - 1,
      off: 0,
      foot: [SILL, SILL],
      head: [HEAD, HEAD],
      sill: SILL,
      rise,
      lookAt: CLEAR,
    });
  }

  // Slim rails across it, that catch the light.
  b.use(RAIL);

  for (let i = 0; i <= 6; i++) {
    const y = SILL + rise * i;
    const v = lean(y);
    strip(
      e,
      [START, STOP],
      [v + 0.08, y - 0.04],
      [v + 0.08, y + 0.04],
      [0, 0, 1]
    );
    strip(e, [START, STOP], [v, y + 0.05], [v + 0.08, y + 0.04], [0, 1, 0]);
  }

  const geometry = glass.build();
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const [ox, , oz] = e.at([0, 0, 0]);
  const [px, , pz] = e.at([0, 0, 1]);
  const out: Place = [px - ox, pz - oz];
  const slope = (HEAD_IN - FOOT_IN) / (HEAD - SILL);
  const long = Math.hypot(1, slope);

  for (let i = 0; i < position.count; i++) {
    const far = (position.getY(i) - SILL) * slope;
    position.setX(i, position.getX(i) + out[0] * far);
    position.setZ(i, position.getZ(i) + out[1] * far);
    normal.setXYZ(i, out[0] / long, -slope / long, out[1] / long);
  }

  return geometry;
}

/** The hall behind the glass: a likeness, with its posts, braces and shops. */
function hall(b: ModelBuilder, e: Elevation) {
  const all: Span = [START - 0.6, STOP + 0.4];
  const far = -21;
  const floor = SILL + 0.02;
  const ceiling = (v: number) => roofAt(v) - 1.3;

  b.use(0x606060, 0x303030);
  strip(e, all, [FOOT_IN, floor], [far, floor], [0, 1, 0]);
  b.use(0xb0b0b0, 0x565656);
  strip(
    e,
    all,
    [HEAD_IN - 0.1, ceiling(HEAD_IN)],
    [far, ceiling(far)],
    [0, -1, 0]
  );

  // Shops, their signs, and offices over them that look down on it.
  const shops = 40;

  for (let i = 0; i < shops; i++) {
    const [l, r] = [i, i + 1].map(
      (k) => all[0] + ((all[1] - all[0]) * k) / shops
    );

    const tone = 0x40 + Math.round(roll(i) * 0x50);
    const glow = 0x24 + Math.round(roll(i + 77) ** 2 * 0x58);

    b.use(tone * 0x010101, glow * 0x010101);
    strip(e, [l, r], [far, floor], [far, floor + 2.3], [0, 0, 1]);
    b.use(0xb0b0b0, roll(i + 340) > 0.5 ? 0xe0e0e0 : 0x505050);

    const wide = 0.8 + 1.8 * roll(i + 410);
    const sign = floor + 1.7 + 0.5 * roll(i + 430);

    strip(
      e,
      [l + 0.4, l + 0.4 + wide],
      [far + 0.1, sign],
      [far + 0.1, sign + 0.32],
      [0, 0, 1]
    );
    b.use(0x808080, roll(i + 200) > 0.55 ? 0x7c7c7c : 0x2c2c2c);
    strip(e, [l + 0.3, r], [far, floor + 3.8], [far, floor + 4.8], [0, 0, 1]);
    b.use(0x3a3a3a);
    strip(e, [l, l + 0.3], [far, floor + 3.8], [far, floor + 4.8], [0, 0, 1]);
  }

  b.use(0x9a9a9a, 0x464646);
  strip(e, all, [far, floor + 2.3], [far, floor + 3.8], [0, 0, 1]);
  strip(e, all, [far, floor + 4.8], [far, ceiling(far)], [0, 0, 1]);

  for (const u of all)
    e.face(
      [
        [u, floor, FOOT_IN],
        [u, HEAD, HEAD_IN],
        [u, ceiling(HEAD_IN), HEAD_IN],
        [u, ceiling(far), far],
        [u, floor, far],
      ],
      [u < 50 ? 1 : -1, 0, 0]
    );

  // The food court's tables and the people at them, against the light.
  b.use(0x3a3a3a, 0x0c0c0c);

  for (let i = 0; i < 80; i++) {
    const u = 5 + i * 1.6 + roll(i + 11) * 0.9;
    const v = -7.9 - roll(i + 71) * 5;

    e.block(
      [u, u + 0.4 + roll(i + 31) * 0.7],
      [floor, floor + 0.6 + 0.8 * roll(i + 51) ** 2],
      v,
      v - 0.5,
      "upright"
    );
  }

  b.use(LAMP_OFF, LAMP);

  for (let k = -3; k <= 12; k++)
    for (const v of [-9.5, -15.5]) {
      const u = post(k) + 4.2;
      const y = ceiling(v) - 0.25;
      e.block([u - 0.22, u + 0.22], [y, y + 0.12], v, v - 0.44, "hung");
    }

  b.sides = 6;
  b.use(0xb4b4b4, 0x787878);

  const inside = (y: number) => lean(y) - 0.55;

  for (let k = -3; k <= 12; k++)
    b.cylinder(
      e.at([post(k), floor, inside(SILL)]),
      e.at([post(k), LOUVRE_TOP, inside(LOUVRE_TOP)]),
      0.2
    );

  // Where the council's photos have the braces crossed.
  for (const k of [1, 6, 11, 12])
    for (const [p, q] of [
      [k - 1, k],
      [k, k - 1],
    ])
      b.cylinder(
        e.at([post(p), SILL + 0.2, inside(SILL)]),
        e.at([post(q), HEAD + 0.6, inside(HEAD)]),
        0.13
      );

  b.sides = 8;
}

/** Louvres over the glass, then the roof's underside out to its edge. */
function eaves(b: ModelBuilder, e: Elevation) {
  const all: Span = [START - 0.6, STOP + 0.6];
  const steps = 13;

  for (let i = 0; i < steps; i++) {
    const [y, z] = [i, i + 0.72].map(
      (k) => HEAD + 0.12 + ((LOUVRE_TOP - HEAD - 0.12) * k) / steps
    );

    const last = HEAD + 0.12 + ((LOUVRE_TOP - HEAD - 0.12) * (i + 1)) / steps;
    b.use(LOUVRE);
    strip(e, all, [lean(y), y], [lean(z) + 0.05, z], [0, 0, 1]);
    b.use(SHADE);
    strip(e, all, [lean(z) + 0.05, z], [lean(last), last], [0, 0, 1]);
  }

  const [north, south]: Span = [1, e.length - 1];
  b.use(SOFFIT, 0x303030);
  strip(
    e,
    [north, south],
    [LOUVRE_IN - 0.2, LOUVRE_TOP],
    [FOLD[0], FOLD[1]],
    [0, -1, 0]
  );
  b.use(FACET, 0x141414);
  e.face(
    [
      [north, FOLD[1], FOLD[0]],
      [south, FOLD[1], FOLD[0]],
      [e.length, EDGE, 0],
      [0, EDGE, 0],
    ],
    [0, -1, 0.6]
  );

  // Joints between its sheets.
  b.use(0x686868);

  for (let u = post(-3); u < south; u += BAY / 3) {
    const under = 0.012;
    const [v, w] = [LOUVRE_IN, FOLD[0]];
    e.face(
      [
        [u, LOUVRE_TOP + 0.05 - under, v],
        [u + 0.05, LOUVRE_TOP + 0.05 - under, v],
        [u + 0.05, FOLD[1] - under, w],
        [u, FOLD[1] - under, w],
      ],
      [0, -1, 0]
    );
    e.face(
      [
        [u, FOLD[1] - under, w + 0.01],
        [u + 0.05, FOLD[1] - under, w + 0.01],
        [u + 0.05, EDGE - under, 0.01],
        [u, EDGE - under, 0.01],
      ],
      [0, -1, 0.6]
    );
  }

  // Two grilles let into it.
  b.use(0x3c3c3c);

  for (const k of [2, 8])
    strip(
      e,
      [post(k), post(k + 2)],
      [LOUVRE_IN + 0.1, LOUVRE_TOP + 0.01],
      [-3.2, LOUVRE_TOP + 0.22],
      [0, -1, 0]
    );

  // The sodium lamps that light the apron.
  for (let k = -3; k <= 12; k++) {
    const u = post(k) + 3.5;

    if (u > south - 1) continue;
    b.use(LAMP_OFF, LAMP);
    e.block([u - 0.36, u + 0.36], [13.9, 14.12], -1.95, -2.45);
  }

  b.use(0xd0d0d0);
  strip(e, [0, e.length], [0, EDGE], [0.02, TOP], [0, 0, 1]);
  b.use(ROOFING);
  strip(e, [0, e.length], [0.02, TOP], [-1.75, 15.32], [0, 1, 0]);
}

/** One end of the roof, over a pier: the wall stands in from its edge. */
function end(
  b: ModelBuilder,
  e: Elevation,
  /** The way along it from the apron, 1 to the right. */
  way: number,
  /** How far it goes, and its foot. */
  length: number,
  foot: number
) {
  const from = way > 0 ? 0 : e.length;
  const at = (d: number) => from + way * d;
  const top = (d: number) => roofAt(-d) + 0.28;
  const back = -1.05;
  const under = (d: number) => top(d) - 0.95;

  const face = (points: Span[], v: number) =>
    e.face(
      points.map(([d, y]): Spot => [at(d), y, v]),
      [0, 0, 1]
    );

  // Round the corner from the leaning glass: louvres over a slot of it.
  b.use(PANEL);
  face(
    [
      [6, foot],
      [length, foot],
      [length, under(length)],
      [6, under(6)],
    ],
    back
  );
  b.use(0x484848);
  face(
    [
      [-lean(HEAD), HEAD],
      [6, HEAD],
      [6, under(6)],
      [-lean(LOUVRE_TOP) - 0.4, under(4)],
    ],
    back
  );
  b.use(0x3a3a3a, 0x686868);
  face(
    [
      [-lean(foot), foot],
      [6.05, foot],
      [6.05, HEAD],
      [-lean(HEAD), HEAD],
    ],
    back - 0.02
  );

  b.use(JOINT);

  for (let d = 9.6; d < length - 1; d += 3.6)
    face(
      [
        [d, foot],
        [d + 0.05, foot],
        [d + 0.05, under(d)],
        [d, under(d)],
      ],
      back + 0.01
    );

  // The roof's underside there, its edge, and what's left at the corner.
  b.use(FACET, 0x101010);
  e.face(
    [
      [at(-FOLD[0]), under(1.6), back],
      [at(length), under(length), back],
      [at(length), top(length) - 0.2, 0],
      [at(0), EDGE, 0],
    ],
    [0, -1, 0.6]
  );
  b.use(SOFFIT);
  face(
    [
      [1.5, under(1.5) + 0.05],
      [4.4, LOUVRE_TOP - 0.02],
      [6, under(6) + 0.05],
    ],
    back + 0.02
  );
  b.use(0xd0d0d0);
  e.face(
    [
      [at(0), EDGE, 0],
      [at(length), top(length) - 0.2, 0],
      [at(length), top(length), 0.02],
      [at(0), TOP, 0.02],
    ],
    [0, 0, 1]
  );
  b.use(ROOFING);
  e.face(
    [
      [at(0), TOP, 0.02],
      [at(length), top(length), 0.02],
      [at(length), top(length), -1.1],
      [at(0), TOP, -1.1],
    ],
    [0, 1, 0]
  );
}

/** A gate's lobby, glass at its north end and white at its other. */
function lobby(
  b: ModelBuilder,
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [from, to]: Span,
  ribbon: boolean
) {
  const front = -0.95;
  const slant = (y: number) => lean(Math.max(y, SILL)) - 0.02;

  const side = (u: number, facing: number, low: number, high: number) =>
    e.face(
      [
        [u, low, front],
        [u, high, front],
        [u, high, slant(high)],
        [u, SILL, FOOT_IN],
        [u, low, FOOT_IN],
      ],
      [facing, 0, 0]
    );

  b.use(WHITE);
  const white: Span[] = [];

  if (from > l) white.push([l, from]);

  if (to < r) white.push([to, r]);

  for (const [p, q] of white)
    if (ribbon) {
      e.block([p, q], [GROUND, 5.3], front, front - 0.2, "upright");
      e.block([p, q], [6.35, LOBBY_TOP - 0.3], front, front - 0.2, "upright");
      b.use(0x3a3a3a, 0x707070);
      strip(e, [p, q], [front - 0.12, 5.3], [front - 0.12, 6.35], [0, 0, 1]);
      b.use(WHITE);
    } else
      e.block([p, q], [GROUND, LOBBY_TOP - 0.3], front, front - 0.2, "upright");

  for (const [u, facing] of [
    [l, -1],
    [r, 1],
  ])
    side(u, facing, GROUND, LOBBY_TOP - 0.3);

  // The glass, its floor and the stairs behind it.
  b.use(0x4a4a4a, 0x585858);
  strip(
    e,
    [from, to],
    [front - 3.2, 0.3],
    [front - 3.2, LOBBY_TOP - 0.3],
    [0, 0, 1]
  );
  b.use(0x9a9a9a, 0x606060);
  e.block([from, to], [3.6, 3.95], front - 0.25, front - 3.1);
  e.band(
    [
      [from + 0.4, 0.6],
      [to - 0.6, 3.7],
    ],
    0.5,
    front - 1.2,
    front - 2.4
  );
  b.use(WHITE);
  e.block([from, to], [GROUND, 0.35], front + 0.04, front - 0.3);
  const across = Math.round((to - from) / 2);

  const stations = straight(
    e.place(from, front - 0.05),
    e.place(to, front - 0.05),
    across
  );

  for (let i = 1; i < stations.length; i++)
    glass.bay(stations[i - 1], stations[i], {
      bay: i - 1,
      off: 0,
      foot: [0.35, 0.35],
      head: [LOBBY_TOP - 0.3, LOBBY_TOP - 0.3],
      sill: 0.35,
      rise: 1.21,
      lookAt: CLEAR,
    });

  b.use(RAIL);

  for (let y = 0.35; y < LOBBY_TOP - 0.4; y += 1.21)
    e.block([from, to], [y - 0.03, y + 0.03], front + 0.03, front - 0.03);

  b.use(0x808080);
  e.block(
    [l - 0.15, r + 0.15],
    [LOBBY_TOP - 0.3, LOBBY_TOP],
    front + 0.15,
    lean(LOBBY_TOP) - 0.05
  );
}

/** The canopy over the kerb: the council's block has its top. */
function canopy(b: ModelBuilder, e: Elevation) {
  const [south, north]: Span = [36.9, 128];
  const outer: Span = [12.1, 8.46];
  const fold: Span = [10.9, 7.7];
  const inner: Span = [5.25, 5.9];
  const slope = (fold[1] - inner[1]) / (fold[0] - inner[0]);
  const under = (v: number) => inner[1] + (v - inner[0]) * slope;

  b.use(FACET, 0x585858);
  strip(e, [south, north], inner, fold, [0, -1, 0.3]);
  b.use(FACET, 0x6c6c6c);
  strip(e, [south, north], fold, outer, [0, -1, 0.6]);
  b.use(0x5c5c5c);
  strip(e, [south, north], outer, [12.16, 8.7], [0, 0, 1]);

  // Its ends, closed up to the block's sheet.
  b.use(SOFFIT);

  for (const [u, side] of [
    [south, -1],
    [north, 1],
  ])
    e.face(
      [
        [u, inner[1], inner[0]],
        [u, fold[1], fold[0]],
        [u, outer[1], outer[0]],
        [u, 8.7, 12.16],
        [u, 6.42, 5.1],
      ],
      [side, 0, 0]
    );

  // The beam along the posts.
  b.use(SOFFIT, 0x404040);
  e.block([south, north], [5.9, 6.42], inner[0], 4.55);
  b.use(ROOFING);
  strip(e, [south, north], [inner[0], 6.43], [4.55, 6.43], [0, 1, 0]);

  b.use(0x5a5a5a);

  for (let u = south + 2.11; u < north - 0.5; u += 2.11) {
    e.face(
      [
        [u, inner[1] - 0.012, inner[0]],
        [u + 0.035, inner[1] - 0.012, inner[0]],
        [u + 0.035, fold[1] - 0.012, fold[0]],
        [u, fold[1] - 0.012, fold[0]],
      ],
      [0, -1, 0.3]
    );
    e.face(
      [
        [u, fold[1] - 0.012, fold[0] + 0.012],
        [u + 0.035, fold[1] - 0.012, fold[0] + 0.012],
        [u + 0.035, outer[1] - 0.012, outer[0] + 0.012],
        [u, outer[1] - 0.012, outer[0] + 0.012],
      ],
      [0, -1, 0.6]
    );
  }

  strip(
    e,
    [south, north],
    [7.6, under(7.6) - 0.012],
    [7.64, under(7.64) - 0.012],
    [0, -1, 0.3]
  );

  // Four slots of sky, with blades across them.
  const middle = (south + north) / 2;
  const slots = [-1.5, -0.5, 0.5, 1.5].map((k) => middle + k * 25.3);
  const over = (v: number) => 6.44 + (v - 5.2) * 0.319;

  for (const u of slots) {
    const ends: Span = [u - 4, u + 4];
    b.use(0x6a6a6a, 0x262626);
    strip(
      e,
      ends,
      [6.6, under(6.6) - 0.02],
      [9.1, under(9.1) - 0.02],
      [0, -1, 0.3]
    );
    b.use(0x484848);
    strip(e, ends, [6.9, over(6.9)], [9.3, over(9.3)], [0, 1, -0.3]);

    for (let i = 0; i < 14; i++) {
      const l = u - 3.9 + i * 0.58;
      b.use(FACET, 0x5c5c5c);
      strip(
        e,
        [l, l + 0.12],
        [6.6, under(6.6) - 0.06],
        [9.1, under(9.1) - 0.06],
        [0, -1, 0.3]
      );
      b.use(0x7c7c7c);
      strip(
        e,
        [l, l + 0.12],
        [6.9, over(6.9) + 0.05],
        [9.3, over(9.3) + 0.05],
        [0, 1, -0.3]
      );
    }
  }

  b.use(LAMP_OFF, LAMP);

  for (let u = south + 1.9; u < north; u += 4.2) {
    const v = 9.8;
    const y = under(v) - 0.014;
    e.face(
      Array.from({ length: 8 }, (_, i): Spot => {
        const angle = ((i + 0.5) / 8) * Math.PI * 2;
        const w = v + Math.sin(angle) * 0.17;

        return [u + Math.cos(angle) * 0.17, y + (w - v) * slope, w];
      }),
      [0, -1, 0.3]
    );
  }

  b.use(WHITE, 0x404040);

  for (const u of slots)
    for (const d of [-4.2, 4.2]) {
      b.sides = 10;
      b.cylinder(e.at([u + d, 3.4, 4.95]), e.at([u + d, 5.95, 4.95]), 0.24);
      b.sides = 6;
      b.cylinder(e.at([u + d, 3.4, 3.7]), e.at([u + d, 6.3, 3.7]), 0.07);
    }

  for (const k of [-1, 0, 1]) {
    b.sides = 10;
    const u = middle + k * 25.3;
    b.cylinder(e.at([u, 3.4, 4.95]), e.at([u, 5.95, 4.95]), 0.24);
  }

  b.sides = 8;
}

/** The kerb side's wall, with three ways in and glass between them. */
function kerb(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const [south, north]: Span = [36.9, 128];
  const middle = (south + north) / 2;
  const ways = [-1, 0, 1].map((k) => middle + k * 25.3);
  const floor = 3.62;
  const out = 3.1;

  // Panels, with glass two floors high between the ways in.
  b.use(0x747474);

  const gaps: Span[] = [
    [south, ways[0] - 8],
    [ways[0] + 8, ways[1] - 8],
    [ways[1] + 8, ways[2] - 8],
    [ways[2] + 8, north],
  ];

  strip(e, [south, north], [0.04, floor], [0.04, 9.15], [0, 0, 1]);

  gaps.forEach(([l, r], i) => {
    const hole = { u: [l + 0.6, r - 0.6], y: [floor, 8.7] } as const;
    e.glaze(glass, hole, {
      v: 0.13,
      across: Math.round((r - l) / 2),
      rise: 1.05,
      seed: i + 1,
      lit: 1,
      glow: 0x90,
      look: DIM,
    });
    b.use(RAIL);

    for (let y = floor + 1.05; y < 8.6; y += 1.05)
      strip(
        e,
        [l + 0.6, r - 0.6],
        [0.17, y - 0.03],
        [0.17, y + 0.03],
        [0, 0, 1]
      );

    // The railing along the footpath, over the way down to arrivals.
    b.use(0x8a8a8a);

    if (i === 0 || i === 3) return;
    e.block([l, r], [4.62, 4.68], out + 0.04, out - 0.04);
    e.block([l, r], [3.76, 3.8], out + 0.03, out - 0.03);
    e.row([l, r], [3.76, 4.65], out, 0.3, 0.05);
  });

  for (const u of ways) {
    // Glass over the porch, below the big roof.
    e.glaze(
      glass,
      { u: [u - 7.8, u + 7.8], y: [6.8, 8.7] },
      { v: 0.13, across: 8, seed: u, lit: 1, glow: 0x70, look: DIM }
    );

    const ends: Span = [u - 8, u + 8];
    b.use(0x505050);
    e.block(ends, [5.85, 6.6], out, 0);
    // An amber band runs round each, lit from the canopy.
    b.use(0x9a9a9a, 0x484848);
    e.block(ends, [5.38, 5.85], out + 0.03, 0, "hung");
    b.use(0x3c3c3c, 0x101010);
    e.block([u - 2.6, u + 2.6], [5.26, 5.88], out + 0.12, out);
    b.use(0xe8e8e8, 0xe0e0e0);
    e.letters("Departures", [u, 5.44, out + 0.13], 0.3, {
      depth: 0.02,
      flat: true,
    });

    b.use(0x747474);
    e.block(ends, [floor - 0.2, 5.38], out - 0.25, 0, "upright");

    const lit = { lit: 1, glow: 0xb8, look: CLEAR, behind: 0x48 };
    e.glaze(
      glass,
      { u: [u - 2.9, u + 7.7], y: [floor, 5.36] },
      { v: out - 0.12, across: 7, seed: u + 1, ...lit }
    );
    b.use(SHADE);

    // Louvres by the doors.
    for (let y = floor + 0.2; y < 5.2; y += 0.24)
      strip(
        e,
        [u - 7.6, u - 3.3],
        [out - 0.23, y],
        [out - 0.2, y + 0.12],
        [0, 0, 1]
      );
    b.use(FRAME);

    for (const d of [-2.95, -1.4, 0.1, 1.6])
      e.block([u + d, u + d + 0.1], [floor, 5.36], out - 0.05, out - 0.2);
  }

  // Lamps under the big roof's eaves.
  b.use(LAMP_OFF, LAMP);

  for (let u = 6; u < e.length - 4; u += BAY)
    e.block([u - 0.15, u + 0.15], [9.1, 9.16], 3.3, 3);
}

/** Gutters down the roof, and two patches of mesh over the hall's lights. */
function roof(b: ModelBuilder, e: Elevation) {
  b.use(0x5e5e5e);

  for (const v of [-21.8, -43.4])
    strip(
      e,
      [0.6, e.length - 0.6],
      [v, roofAt(v) + 0.26],
      [v - 0.34, roofAt(v) + 0.26],
      [0, 1, 0]
    );
}

export const airportTerminal: Civic = {
  id: "airportTerminal",
  name: "Wellington Airport Main Terminal",
  osm: 1160300187,
  site: [1751619.1, 5423136.2, 4.5],
  gone: [
    // The walls at the roof's edge: to the apron, and over each pier.
    {
      outline: [
        [-57.6, -59.2],
        [-55.7, -59.2],
        [-65.4, 77.6],
        [-67.6, 77.6],
      ],
      high: 15.7,
    },
    {
      outline: [
        [-67.3, 76.8],
        [-66.9, 77.6],
        [-15.5, 81.1],
        [-15.5, 79.6],
        [-40, 78],
        [-60, 76.7],
      ],
      high: 15.7,
    },
    {
      outline: [
        [-57.5, -59.2],
        [-16.6, -56.7],
        [-16.6, -55.2],
        [-57.3, -57.6],
      ],
      high: 15.7,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const upright = new PaneBuilder();
    const apron = new Elevation(b, NORTH_WEST, SOUTH_WEST);

    undercroft(b, apron);
    band(b, apron);
    const leaning = apronGlass(b, apron);
    hall(b, apron);
    eaves(b, apron);
    lobby(b, apron, upright, [14.5, 24], [17.3, 24], false);
    lobby(b, apron, upright, [91.7, 104.2], [91.7, 98.3], true);
    roof(b, apron);

    const south = new Elevation(b, SOUTH_WEST, [-15.6, 81]);
    end(b, south, 1, 51.4, 9.9);
    const north = new Elevation(b, [-16.8, -56.1], NORTH_WEST);
    end(b, north, -1, 40.4, GROUND);

    const kerbside = new Elevation(b, SOUTH_EAST, NORTH_EAST);
    canopy(b, kerbside);
    kerb(b, kerbside, upright);

    return { solid: b.build(), glass: joined(leaning, upright.build()) };
  },
};

/** Two lots of panes as one. */
function joined(one: BufferGeometry, two: BufferGeometry) {
  const all = one.clone();

  for (const name of ["position", "normal", "pane", "look"]) {
    const [p, q] = [one, two].map((g) => g.getAttribute(name));
    const values = new Float32Array(p.array.length + q.array.length);
    values.set(p.array);
    values.set(q.array, p.array.length);
    all.setAttribute(name, new BufferAttribute(values, p.itemSize));
  }

  return all;
}
