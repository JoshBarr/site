import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { finished, Spot } from "./forms";
import type { Monument } from "./types";

// The Atatürk Memorial above Tarakena Bay, by Ian Bowman, of 1990: a tall
// crescent of white marble on a red granite disc, open to the south.
//
// The crescent's plan, the disc, the white star, the lines in the paving and
// the stone walls are from the council's aerial photo of 2025. How it's faced,
// the bronze mask, the granite slope at its foot and the slant of its top are
// from two photos on Wikimedia Commons (2020). It stands as high as those and
// the council's lidar make it, to within half a metre.
//
// Atatürk's words on the granite are only lines here, and the cobbles are
// plain. The paving is a little proud, to clear the scene's sloping ground.

/** The crescent's outer curve, and how far round from the front its ends are. */
const RADIUS = 1.4;
const END = 62.5;

/** The inner curve, set forward so that the crescent thins to its ends. */
const HOLLOW = 1.138;
const FORWARD = 0.358;

const FLOOR = 0.16;

const MARBLE = 0xc8c8c8;
const TILES = [0xbcbcbc, 0xc2c2c2, 0xb6b6b6, 0xc6c6c6, 0xbebebe];
const GRANITE = 0x6c6c6c;
const DARK = 0x484848;
const WORDS = 0x9a9a9a;
const COBBLES = 0x7e7e7e;
const LINE = 0xc4c4c4;
const RUBBLE = 0x828282;
const BRONZE = 0x3a3a3a;

/** Its top, higher at the back than at the ends. */
const topAt = (z: number) => FLOOR + 4.9 + (0.65 - z) * 0.4;

const outer = (angle: number): [number, number] => [
  Math.sin(angle) * RADIUS,
  Math.cos(angle) * RADIUS,
];

/** The inner curve, as far along it as `angle` is along the outer one. */
const inner = (angle: number): [number, number] => {
  const end = Math.atan2(1.1, 0.65 - FORWARD);
  const from = (END * Math.PI) / 180;

  const turn =
    Math.PI -
    ((Math.PI - Math.abs(angle)) / (Math.PI - from)) * (Math.PI - end);

  return [
    Math.sin(turn) * Math.sign(angle || 1) * HOLLOW,
    FORWARD + Math.cos(turn) * HOLLOW,
  ];
};

/** Angles from one end round the back to the other. */
const round = (count: number) => {
  const from = (END * Math.PI) / 180;

  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = from + ((Math.PI * 2 - from * 2) * i) / count;

    return angle > Math.PI ? angle - Math.PI * 2 : angle;
  });
};

function crescent(s: Spot) {
  const steps = round(26);
  s.use(MARBLE);

  for (let i = 1; i < steps.length; i++) {
    const [a, b] = [steps[i - 1], steps[i]];
    const [[ax, az], [bx, bz]] = [outer(a), outer(b)];
    const [[cx, cz], [dx, dz]] = [inner(a), inner(b)];
    const within = s.at([(ax + dx) / 2, 2, (az + dz) / 2]);

    s.b.quad(
      within,
      s.at([ax, 0, az]),
      s.at([bx, 0, bz]),
      s.at([bx, topAt(bz), bz]),
      s.at([ax, topAt(az), az])
    );
    s.b.quad(
      within,
      s.at([ax, topAt(az), az]),
      s.at([bx, topAt(bz), bz]),
      s.at([dx, topAt(dz), dz]),
      s.at([cx, topAt(cz), cz])
    );
  }

  for (const side of [-1, 1]) {
    const angle = (END * Math.PI * side) / 180;
    const [[ox, oz], [ix, iz]] = [outer(angle), inner(angle)];

    s.b.quad(
      s.at([ox, 2, oz - 0.5]),
      s.at([ox, 0, oz]),
      s.at([ix, 0, iz]),
      s.at([ix, topAt(iz), iz]),
      s.at([ox, topAt(oz), oz])
    );
  }

  // The tiles inside, no two quite the same white.
  const across = round(16);
  const rows = 19;

  for (let i = 1; i < across.length; i++)
    for (let row = 0; row < rows; row++) {
      const [[ax, az], [bx, bz]] = [inner(across[i - 1]), inner(across[i])];
      const k = Math.sin(i * 12.9 + row * 78.2) * 43758.5;
      const shade = Math.floor((k - Math.floor(k)) * TILES.length);
      const y = (z: number, at: number) => (topAt(z) * at) / rows;

      s.use(TILES[shade]);
      s.b.quad(
        s.at([(ax + bx) * 0.75, y(az, row), (az + bz) * 0.75 - FORWARD]),
        s.at([ax, y(az, row), az]),
        s.at([bx, y(bz, row), bz]),
        s.at([bx, y(bz, row + 1), bz]),
        s.at([ax, y(az, row + 1), az])
      );
    }
}

/** The granite that slopes up inside, with his words on it, and his mask. */
function tribute(s: Spot) {
  const slope = (z: number) => FLOOR + (0.5 - z) * 1.05;

  const edge = round(16)
    .map(inner)
    .filter(([, z]) => z < 0.5);

  s.use(DARK);

  const points = edge.map(([x, z]): Vec =>
    s.at([x * 0.995, slope(z), z * 0.995])
  );

  s.b.polygon(s.at([0, 0, -0.4]), points);

  s.use(WORDS);

  for (let i = 0; i < 9; i++) {
    const z = -0.42 + i * 0.085;
    const half = i === 0 || i === 4 ? 0.4 : 0.52;

    s.b.quad(
      s.at([0, 0, -0.4]),
      s.at([-half, slope(z) + 0.012, z]),
      s.at([half - (i % 3) * 0.06, slope(z) + 0.012, z]),
      s.at([half - (i % 3) * 0.06, slope(z + 0.03) + 0.012, z + 0.03]),
      s.at([-half, slope(z + 0.03) + 0.012, z + 0.03])
    );
  }

  const back = FORWARD - HOLLOW;
  s.use(BRONZE);
  s.ball([0, FLOOR + 2.4, back + 0.05], [0.13, 0.19, 0.12], 10, 6);
  s.limb(
    [
      [0, FLOOR + 2.44, back + 0.15, 0.012],
      [0, FLOOR + 2.36, back + 0.19, 0.026],
    ],
    { sides: 5 }
  );
}

/** A flat five-pointed star, one point toward whoever stands in front. */
function star(s: Spot, at: readonly [number, number], size: number) {
  const points = Array.from({ length: 10 }, (_, i): Vec => {
    const angle = (i / 10) * Math.PI * 2;
    const r = i % 2 ? size * 0.4 : size;

    return [
      at[0] + Math.sin(angle) * r,
      FLOOR + 0.015,
      at[1] + Math.cos(angle) * r,
    ];
  });

  const centre: Vec = [at[0], FLOOR + 0.015, at[1]];

  points.forEach((p, i) =>
    s.b.triangle(
      s.at([at[0], 0, at[1]]),
      s.at(centre),
      s.at(p),
      s.at(points[(i + 1) % 10])
    )
  );
}

/** The disc it stands on, the paved circle, and its middle and size. */
const DISC = [-1.2, 0.95, 2.45] as const;
const CIRCLE = [-2.9, 4, 6.1] as const;

function paving(b: ModelBuilder) {
  // Here x is east and z is south, as on the aerial photo.
  const s = new Spot(b);
  const [x, z, r] = CIRCLE;
  const [dx, dz, inside] = DISC;
  s.use(LINE).turned(
    [
      [-1, r, r, x, z],
      [0.1, r, r, x, z],
    ],
    40
  );
  s.use(COBBLES).turned(
    [
      [0, r - 0.12, r - 0.12, x, z],
      [0.115, r - 0.12, r - 0.12, x, z],
    ],
    40
  );
  s.use(LINE).turned(
    [
      [0, inside + 0.13, inside + 0.13, dx, dz],
      [FLOOR - 0.012, inside + 0.13, inside + 0.13, dx, dz],
    ],
    32
  );
  s.use(GRANITE).turned(
    [
      [0, inside, inside, dx, dz],
      [FLOOR, inside, inside, dx, dz],
    ],
    32
  );

  // Lines from eight points on the circle to touch the disc on either side.
  s.use(LINE);

  for (let i = 0; i < 8; i++) {
    const angle = ((i * 45 - 14) * Math.PI) / 180;
    const [px, pz] = [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
    const [ox, oz] = [dx - px, dz - pz];
    const away = Math.hypot(ox, oz);
    const reach = Math.sqrt(Math.max(away ** 2 - (inside + 0.06) ** 2, 0));

    if (away < inside + 0.3) continue;

    for (const side of [-1, 1]) {
      const turn =
        Math.atan2(oz, ox) + side * Math.asin((inside + 0.06) / away);

      const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
      const [wx, wz] = [-uz * 0.055, ux * 0.055];
      const [ex, ez] = [px + ux * reach, pz + uz * reach];

      s.b.quad(
        s.at([px, 0, pz]),
        s.at([px - wx, 0.128, pz - wz]),
        s.at([ex - wx, 0.128, ez - wz]),
        s.at([ex + wx, 0.128, ez + wz]),
        s.at([px + wx, 0.128, pz + wz])
      );
    }
  }

  // Low walls of beach stones round the back.
  for (const [from, to, seed] of [
    [-126, -73, 1],
    [-48, 9, 5],
  ]) {
    const steps = 12;

    for (let i = 0; i < steps; i++) {
      const [a, c] = [i, i + 0.97].map(
        (k) => ((from + ((to - from) * k) / steps) * Math.PI) / 180
      );

      const jut = Math.sin(seed + i * 2.4) * 0.05;
      const top = 0.88 + Math.sin(seed * 3 + i * 4.1) * 0.05;

      const corner = (angle: number, out: number, y: number): Vec => [
        x + Math.cos(angle) * out,
        y,
        z + Math.sin(angle) * out,
      ];

      s.use(i % 2 ? RUBBLE : 0x767676).loft(
        [-0.4, top - 0.12, top].map((y, k) => {
          const slim = k === 2 ? 0.07 : 0;

          return [
            corner(a, 6.32 + jut + slim, y),
            corner(c, 6.32 + jut + slim, y),
            corner(c, 6.78 + jut - slim, y),
            corner(a, 6.78 + jut - slim, y),
          ];
        })
      );
    }
  }
}

export const ataturkMemorial: Monument = {
  id: "ataturkMemorial",
  name: "Atatürk Memorial",
  site: [1752395, 5421706, 53.96],
  clear: 6,
  create() {
    const b = new ModelBuilder();
    paving(b);

    const s = new Spot(b, { at: [-0.74, 0, 0.13], facing: 206.5 });
    crescent(s);
    tribute(s);
    s.use(LINE);
    star(s, [0, 1.25], 0.5);

    return finished(b, undefined, 9);
  },
};
