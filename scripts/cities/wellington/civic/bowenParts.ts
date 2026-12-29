import { ShapeUtils, Vector2 } from "three/webgpu";
import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { type Elevation, type Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, type Look, type PaneBuilder, straight } from "./shapes";

// What 40 and 44 Bowen Street are both made of (bowen40.ts, bowen44.ts and the
// atrium between them, bowenAtrium.ts): dark glass hung over floors of lit
// offices, bronze fins, and splayed columns under it at the street.
//
// All three are about one place, and heights in them are metres above the sea
// until `up` makes them the model's.

export const SITE = [1748590, 5428868, 17.8] as const;

export const up = (height: number) => height - SITE[2];

/** What the scene stretches the ground by, and the buildings on it aren't. */
const STRETCH = 1.15;

/** Where the ground's drawn, by its real height. */
export const ground = (height: number) => (height - SITE[2]) * STRETCH;

/** From one floor to the next, and how much of that you can see in through. */
const STOREY = 4;
const CLEAR = 3.4;

export const BRONZE = 0x8a8a8a;
export const DARK_BRONZE = 0x565656;
export const SOFFIT = 0x747474;
export const CONCRETE = 0x9a9a9a;
export const STONE = 0x6c6c6c;
export const ROOF = 0x5a5a5a;
export const RIBBED = 0x505050;
export const SHADE = 0x3a3a3a;
export const PALE = 0xb4b4b4;
export const WHITE = 0xc8c8c8;

const COLUMN = 0x787878;
const LAMP = 0x808080;
const LIT = 0xffffff;

export const WINDOW: Look = { tone: 0.035, day: 0.62, night: 0.16, mesh: 0 };

/** Glass with the edge of a floor behind it. */
export const SPANDREL: Look = { tone: 0.03, day: 0.97, night: 0.97, mesh: 0 };

export const grey = (k: number) =>
  Math.round(255 * Math.min(Math.max(k, 0), 1)) * 0x010101;

/** A level shape, however many corners it has, seen from above or below. */
export function sheet(
  b: ModelBuilder,
  outline: readonly Place[],
  y: number,
  faces: "up" | "down"
) {
  const beyond = y + (faces === "up" ? -20 : 20);

  const triangles = ShapeUtils.triangulateShape(
    outline.map(([x, z]) => new Vector2(x, z)),
    []
  );

  for (const triangle of triangles) {
    const [p, q, r] = triangle.map((i): Vec => [
      outline[i][0],
      y,
      outline[i][1],
    ]);

    b.triangle([p[0], beyond, p[2]], p, q, r);
  }
}

/**
 * Paving or a floor that slopes as the ground does, `deep` at its sides: the
 * left and right ends of each line across it, from the back to the front.
 */
export function laid(
  b: ModelBuilder,
  rows: readonly (readonly [Vec, Vec])[],
  deep: number
) {
  const under = ([x, y, z]: Vec): Vec => [x, y - deep, z];

  for (let i = 1; i < rows.length; i++) {
    const [[a, c], [d, e]] = [rows[i - 1], rows[i]];
    const middle: Vec = [(a[0] + e[0]) / 2, a[1] - deep, (a[2] + e[2]) / 2];
    b.quad(middle, a, c, e, d);
    b.quad(middle, a, d, under(d), under(a));
    b.quad(middle, c, e, under(e), under(c));
  }

  const [l, r] = rows[rows.length - 1];
  const [back] = rows[rows.length - 2];
  b.quad([back[0], l[1] - deep, back[2]], l, r, under(r), under(l));
}

/** The upright sides of a shape, all the way round, seen from outside it. */
export function sides(
  b: ModelBuilder,
  outline: readonly Place[],
  [low, high]: Span,
  within = false
) {
  const middle = [0, 1].map(
    (k) => outline.reduce((sum, p) => sum + p[k], 0) / outline.length
  );

  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];

    const inside: Vec = within
      ? [p[0] + q[0] - middle[0], (low + high) / 2, p[1] + q[1] - middle[1]]
      : [middle[0], (low + high) / 2, middle[1]];

    b.quad(
      inside,
      [p[0], low, p[1]],
      [q[0], low, q[1]],
      [q[0], high, q[1]],
      [p[0], high, p[1]]
    );
  });
}

/** Something with upright sides and a flat top. */
export function block(
  b: ModelBuilder,
  outline: readonly Place[],
  [low, high]: Span
) {
  sides(b, outline, [low, high]);
  sheet(b, outline, high, "up");
}

/**
 * Glass over part of a wall, in panes `pane` m wide or so: windows from each
 * floor up, and dark glass from there to the next.
 */
export function curtain(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  { pane = 1.5, floor = 23, off = 0 } = {}
) {
  const panes = Math.max(1, Math.round((r - l) / pane));
  const stations = straight(wall.place(l, 0), wall.place(r, 0), panes);
  const zero = floor - STOREY * Math.ceil((floor - low) / STOREY);

  for (let y = zero; y < high; y += STOREY)
    for (const [foot, head, look] of [
      [y, y + CLEAR, WINDOW],
      [y + CLEAR, y + STOREY, SPANDREL],
    ] as const) {
      const from = up(Math.max(foot, low));
      const to = up(Math.min(head, high));

      if (to - from < 0.01) continue;

      for (let i = 0; i < panes; i++)
        glass.bay(stations[i], stations[i + 1], {
          bay: i,
          off,
          foot: [from, from],
          head: [to, to],
          sill: up(floor),
          rise: STOREY,
          lookAt: look,
        });
    }
}

/** What's between the fins on a wall, and those fins, from their left edges. */
export interface Row {
  y: Span;
  fins: readonly number[];
}

/** Glass with flat bronze fins let into it, that step along every two floors. */
export function finned(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  rows: readonly Row[],
  { wide = 0.8, pane = 1.5 } = {}
) {
  for (const { y, fins } of rows) {
    const own = fins.filter((u) => u > l + 0.4 && u + wide < r - 0.4);

    [l, ...own.map((u) => u + wide)].forEach((from, i) =>
      curtain(wall, glass, [from, own[i] ?? r], y, { pane })
    );

    const [low, high] = [up(y[0]), up(y[1])];

    for (const u of own) {
      // Each has a dark slot down its left side.
      wall.b.use(SHADE);
      patch(wall, [u, u + 0.13], [low, high], -0.06);
      wall.b.use(BRONZE);
      wall.block([u + 0.13, u + wide], [low, high - 0.12], 0.05, -0.06);
    }
  }
}

/** The blade that stands square to the glass at each step of a front. */
export function blade(
  b: ModelBuilder,
  wall: Elevation,
  u: number,
  [low, high]: Span
) {
  b.use(DARK_BRONZE);
  board(b, wall.place(u, 0.02), wall.place(u, 0.52), [low, high], 0.13);
}

function within(outline: readonly Place[], x: number, z: number) {
  let inside = false;

  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];

    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      inside = !inside;
  });

  return inside;
}

/** Whether a place has an outline all round it, `margin` m off. */
const clear = (outline: readonly Place[], [x, z]: Place, margin: number) =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].every(([i, j]) => within(outline, x + i * margin, z + j * margin));

const touches = (outline: readonly Place[], [x, z]: Place, margin: number) =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [0, 0],
  ].some(([i, j]) => within(outline, x + i * margin, z + j * margin));

/** An outline drawn in by `by` m, near enough, for what's behind its glass. */
function inset(outline: readonly Place[], by: number) {
  const n = outline.length;

  return outline.map((p, i): Place => {
    const [a, c] = [outline[(i + n - 1) % n], outline[(i + 1) % n]];

    const [u, v] = [
      [p, a],
      [c, p],
    ].map(([s, t]) => {
      const [dx, dz] = [s[0] - t[0], s[1] - t[1]];
      const length = Math.hypot(dx, dz);

      return [dz / length, -dx / length];
    });

    const [x, z] = [u[0] + v[0], u[1] + v[1]];
    const k = (2 * by) / Math.max(x * x + z * z, 0.8);

    return [p[0] + x * k, p[1] + z * k];
  });
}

/** The two buildings' own axes, a little off north. */
const ALONG: Place = [0.0581, -0.9983];
const ACROSS: Place = [0.9983, 0.0581];

const at = (u: number, v: number): Place => [
  ACROSS[0] * u + ALONG[0] * v,
  ACROSS[1] * u + ALONG[1] * v,
];

/** A level strip `long` across the building and `deep` along it. */
function strip(
  b: ModelBuilder,
  [x, z]: Place,
  y: number,
  long: number,
  deep: number,
  faces: 1 | -1
) {
  const corner = (i: number, j: number): Vec => {
    const [dx, dz] = at((i * long) / 2, (j * deep) / 2);

    return [x + dx, y, z + dz];
  };

  b.quad(
    [x, y - faces, z],
    corner(-1, -1),
    corner(1, -1),
    corner(1, 1),
    corner(-1, 1)
  );
}

/** The same each time, and different for each: 0 to 1. */
const roll = (seed: number) => {
  let n = Math.round(seed) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/**
 * One floor of offices, all but what's far from the glass: `core` is where the
 * lifts and meeting rooms are. `lit` is how bright it is at night, of 1.
 */
export function offices(
  b: ModelBuilder,
  outline: readonly Place[],
  core: readonly Place[],
  floor: number,
  { lit = 1, tall = CLEAR, desks = true } = {}
) {
  const edge = inset(outline, 0.16);
  const glow = (k: number) => grey(k * lit);
  const [low, high] = [up(floor), up(floor + tall)];

  b.use(0x4c4c4c, glow(0.2));
  sheet(b, edge, low + 0.02, "up");
  b.use(0xa8a8a8, glow(0.5));
  sheet(b, edge, high, "down");
  b.use(0x8c8c8c, glow(0.48));
  sides(b, core, [low, high]);

  // Long lamps in rows, and desks by the windows.
  const xs = outline.map(([x]) => x);
  const zs = outline.map(([, z]) => z);
  const middle: Place = [(xs[0] + xs[1]) / 2, (zs[0] + zs[1]) / 2];

  const reach = Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...zs) - Math.min(...zs)
  );

  const each = (
    [wide, deep]: Place,
    margin: number,
    draw: (place: Place, chance: number) => void
  ) => {
    const [columns, rows] = [Math.ceil(reach / wide), Math.ceil(reach / deep)];

    for (let i = -columns; i <= columns; i++)
      for (let j = -rows; j <= rows; j++) {
        const [dx, dz] = at(i * wide, j * deep);
        const place: Place = [middle[0] + dx, middle[1] + dz];

        if (clear(edge, place, margin) && !touches(core, place, 0.6))
          draw(place, roll(floor * 7919 + i * 131 + j * 17 + 5000));
      }
  };

  b.use(LAMP, lit > 0.15 ? grey(0.35 + 0.65 * lit) : 0x181818);
  each([3.6, 3.2], 0.75, (place) =>
    strip(b, place, high - 0.03, 1.3, 0.24, -1)
  );

  if (!desks) return;

  each([4.4, 3.3], 1.3, (place, chance) => {
    if (chance > 0.62 || clear(edge, place, 5.5)) return;
    b.use(0xbcbcbc, glow(0.4));
    strip(b, place, low + 0.74, 1.7, 1.5, 1);

    // Two screens, back to back.
    const [x, z] = place;
    const [dx, dz] = at(0.6, 0);
    b.use(0x3e3e3e, glow(0.1));
    b.quad(
      [x - ALONG[0], low + 1, z - ALONG[1]],
      [x - dx, low + 0.86, z - dz],
      [x + dx, low + 0.86, z + dz],
      [x + dx, low + 1.22, z + dz],
      [x - dx, low + 1.22, z - dz]
    );
  });
}

/** How far a splayed column's legs lean out, for each metre up. */
const SPLAY = 0.27;

/** A V of two legs on a pale block: `way` is along the street. */
export function splayed(
  b: ModelBuilder,
  [x, z]: Place,
  foot: number,
  top: number,
  way: Place
) {
  const corner = (u: number, v: number, y: number): Vec => [
    x + way[0] * u - way[1] * v,
    y,
    z + way[1] * u + way[0] * v,
  ];

  const section = (u: number, half: number, deep: number, y: number) => [
    corner(u - half, -deep, y),
    corner(u + half, -deep, y),
    corner(u + half, deep, y),
    corner(u - half, deep, y),
  ];

  const head = foot + 0.85;
  b.use(PALE);
  b.loft([
    section(0, 0.82, 0.55, foot - 1),
    section(0, 0.78, 0.52, foot),
    section(0, 0.6, 0.42, head),
  ]);

  b.use(COLUMN);

  for (const side of [-1, 1])
    b.loft(
      [
        section(side * 0.18, 0.24, 0.2, head),
        section(side * (0.18 + SPLAY * (top - head)), 0.28, 0.2, top),
      ],
      { caps: false }
    );
}

/** Small lamps let into a soffit, `every` m along a line. */
export function downlights(
  b: ModelBuilder,
  [ax, az]: Place,
  [bx, bz]: Place,
  y: number,
  every = 2.6
) {
  const count = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / every));

  b.use(LAMP, LIT);

  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    strip(b, [ax + (bx - ax) * t, az + (bz - az) * t], y - 0.02, 0.5, 0.16, -1);
  }
}

/** A row of chillers in a plant room's open side, with two lines of fans. */
export function chillers(
  b: ModelBuilder,
  [x, z]: Place,
  [long, wide]: Place,
  [low, high]: Span,
  way: "along" | "across"
) {
  const [du, dv] = way === "along" ? [ALONG, ACROSS] : [ACROSS, ALONG];

  const place = (u: number, v: number): Place => [
    x + du[0] * u + dv[0] * v,
    z + du[1] * u + dv[1] * v,
  ];

  b.use(WHITE);
  block(
    b,
    [
      place(-long / 2, -wide / 2),
      place(long / 2, -wide / 2),
      place(long / 2, wide / 2),
      place(-long / 2, wide / 2),
    ],
    [low, high]
  );

  b.use(SHADE);
  const fans = Math.floor((long * 0.72) / 1.1);

  for (let i = 0; i < fans; i++)
    for (const v of [-wide / 4, wide / 4]) {
      const [cx, cz] = place(-long / 2 + 0.7 + i * 1.1, v);

      sheet(
        b,
        Array.from({ length: 6 }, (_, k): Place => [
          cx + Math.cos((k * Math.PI) / 3) * 0.4,
          cz + Math.sin((k * Math.PI) / 3) * 0.4,
        ]),
        high + 0.02,
        "up"
      );
    }
}

/** A parapet's inside and its coping, round a roof `deck` high. */
export function parapet(
  b: ModelBuilder,
  outline: readonly Place[],
  deck: number,
  top: number,
  thick = 0.4
) {
  const inner = inset(outline, thick);

  b.use(RIBBED);
  outline.forEach((p, i) => {
    const j = (i + 1) % outline.length;
    const [q, s, t] = [outline[j], inner[j], inner[i]];

    b.quad(
      [p[0], top - 5, p[1]],
      [p[0], top, p[1]],
      [q[0], top, q[1]],
      [s[0], top, s[1]],
      [t[0], top, t[1]]
    );
    b.quad(
      [(p[0] + q[0]) / 2, (deck + top) / 2, (p[1] + q[1]) / 2],
      [t[0], deck, t[1]],
      [s[0], deck, s[1]],
      [s[0], top, s[1]],
      [t[0], top, t[1]]
    );
  });
}
