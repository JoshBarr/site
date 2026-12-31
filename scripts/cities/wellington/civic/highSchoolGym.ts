import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Span } from "./elevation";
import { cleared, CONCRETE, oblong, ROOF, yard } from "./highSchoolParts";
import { around, bar, patch } from "./officeFronts";
import type { Civic } from "./types";

// The street half of Wellington High School's gymnasium: the old one, of the
// same years and hand as the concrete blocks beside it. A deep band of
// board-marked concrete goes right round, on columns with walls of bare blocks
// between, under a green roof that sweeps up to a long lantern.
//
// Set out off the council's textured model of 2022, and Alixun's photos of the
// street of April 2025 on Panoramax. The north end's off JTB Architects' photo
// of 2012 from the field. The new hall behind it is highSchoolNorth.ts.
//
// Guessed: the walls behind the planting on the street, and its south end past
// the doors.

const SITE = [1748582.8, 5426382.2, 25.7] as const;

const frame = yard(SITE);
const { at, block, deck, level, side } = frame;

const U: Span = [23, 53.25];
const V: Span = [-27.4, -5.5];

/** The concrete band. */
const [SOFFIT, EAVES] = [level(27.85), level(29.3)];
const BLOCKS = 0x747474;

function walls(b: ModelBuilder) {
  const foot = level(22) - 1;

  oblong(U, V).forEach((line, k) => {
    const wall = side(b, ...line);
    const { length } = wall;

    b.use(CONCRETE);
    bar(wall, [0, length], [SOFFIT, EAVES], 0, -1.4);
    b.use(0x6c6c6c);

    // The joints between its panels, and the boards' own lines.
    for (let u = 3.65; u < length - 1; u += 3.65)
      patch(wall, around(u, 0.025), [SOFFIT, EAVES], 0.012);

    for (const t of [0.2, 0.4, 0.6, 0.8])
      patch(
        wall,
        [0, length],
        around(SOFFIT + (EAVES - SOFFIT) * t, 0.012),
        0.01
      );

    // The new hall stands against the east side.
    if (k === 1) return;

    b.use(BLOCKS);
    patch(wall, [0.4, length - 0.4], [foot, SOFFIT], -1.35);
    b.use(0x666666);

    for (let y = SOFFIT - 0.45; y > foot + 0.8; y -= 0.45)
      patch(wall, [0.4, length - 0.4], [y, y + 0.025], -1.34);

    b.use(CONCRETE);
    const n = Math.round((length - 1.4) / 7.2);

    for (let i = 0; i <= n; i++) {
      const u = 0.7 + ((length - 1.4) * i) / n;
      wall.block(around(u, 0.3), [foot, SOFFIT], -0.35, -1.36, "upright");
    }

    // Red pipes stand by the columns.
    b.use(0x4c4c4c);

    for (let i = 1; i < n; i++) {
      const u = 1.2 + ((length - 1.4) * i) / n;
      wall.block(around(u, 0.07), [foot, SOFFIT], -0.6, -0.74, "upright");
    }
  });

  // White doors at the south end, with a painted panel over them.
  const south = side(b, [U[0], V[0]], [U[0], V[1]]);
  const doors: Span = [2.9, 5.5];
  const sill = level(24.6);
  b.use(0x9a9a9a);
  patch(south, doors, [sill - 1, SOFFIT], -1.3);
  b.use(0x888888);
  patch(
    south,
    [doors[0] + 0.1, doors[1] - 0.1],
    [sill + 2.2, SOFFIT - 0.1],
    -1.28
  );
  b.use(0xb0b0b0);
  patch(south, [doors[0] + 0.1, doors[1] - 0.1], [sill - 1, sill + 2.1], -1.28);
  b.use(0x5e5e5e);
  patch(south, around(4.2, 0.02), [sill - 1, sill + 2.1], -1.27);

  // And a plain grey one at the north, under the edge of the new hall's canopy.
  const north = side(b, [U[1], V[1]], [U[1], V[0]]);
  b.use(0x8a8a8a);
  patch(north, [2.1, 4.1], [level(23) - 0.5, level(25.7)], -1.3);
}

function roof(b: ModelBuilder) {
  const outer = oblong([U[0] + 0.05, U[1] - 0.05], [V[0] + 0.05, V[1] - 0.05]);
  const foot = oblong([29.1, 47.1], [-21.3, -11.8]);
  const neck = oblong([29.5, 46.7], [-20.9, -12.2]);
  const [low, bend, high] = [3.6, 3.95, 5].map((rise) => EAVES + rise);
  const inside: Vec = at(38, -16.5, EAVES - 30);

  outer.forEach(([p, q], k) => {
    const [r, s] = foot[k];
    const [m, n] = neck[k];

    b.use(ROOF);
    b.quad(
      inside,
      at(...p, EAVES),
      at(...q, EAVES),
      at(...s, low),
      at(...r, low)
    );
    b.use(0x6c6c6c);
    b.quad(
      inside,
      at(...r, low),
      at(...s, low),
      at(...n, bend),
      at(...m, bend)
    );

    const wall = side(b, m, n);
    b.use(0x707070);
    patch(wall, [0, wall.length], [bend, high], 0);
    b.use(0x606060);
    wall.row([0.05, wall.length - 0.05], [bend, high], 0.02, 0.5, 0.12);
    b.use(0x4a4a4a);
    bar(wall, [-0.15, wall.length + 0.15], [high, high + 0.12], 0.18, 0);

    // Every few of its ribs, as far up as the hip.
    const eave = side(b, p, q);
    const { length } = eave;
    const from = k % 2 ? 6.05 : k ? 6.25 : 6.05;
    const deep = Math.hypot(r[0] - p[0], r[1] - p[1]) / Math.SQRT2;
    b.use(0x6a6a6a);

    for (let u = 0.8; u < length - 0.4; u += 0.8) {
      const t = Math.min(u / from, (length - u) / from, 1);

      eave.face(
        [
          [u - 0.04, EAVES + 0.03, 0],
          [u + 0.04, EAVES + 0.03, 0],
          [u + 0.04, EAVES + (low - EAVES) * t + 0.03, -deep * t],
          [u - 0.04, EAVES + (low - EAVES) * t + 0.03, -deep * t],
        ],
        [0, 1, 0]
      );
    }
  });

  // Flat on top: new black sheet at one end, old pale stuff at the other.
  b.use(0x9a9a9a);
  deck(b, [29.35, 38.6], [-21.05, -12.05], high + 0.12);
  b.use(0x444444);
  deck(b, [38.6, 46.85], [-21.05, -12.05], high + 0.12);

  for (const u of [32.7, 35.05, 41.1, 43.5])
    for (const v of [-18, -15.55]) {
      b.use(0xa8a8a8);
      block(b, around(u, 0.62), around(v, 0.62), [high, high + 0.4]);
      b.use(0x4a4a4a, 0x141414);
      deck(b, around(u, 0.42), around(v, 0.42), high + 0.42);
    }
}

export const highSchoolGym: Civic = {
  id: "high-school-gym",
  name: "Wellington High School, Old Gymnasium",
  osm: 221801355,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [cleared(frame, [22.4, 54], [-28.2, -5])],
  create: () => {
    const b = new ModelBuilder();
    walls(b);
    roof(b);

    return { solid: b.build() };
  },
};
