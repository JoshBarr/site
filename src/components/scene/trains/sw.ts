import { WINDOW_GLOW, type Vec } from "../models/builder";
import {
  GLASS,
  RUBBER,
  STEEL,
  TRIM,
  TransitBuilder,
  type TransitLevel,
} from "../models/transit";
import { coupler, runningGear, sides } from "./hauled";
import type { CarSize } from "./models";
import { GAP } from "./run";

const NAVY = 0x363636,
  STRIPE = 0xcacaca,
  ROOF = 0x454545;

const EAVES = 3.06,
  FLOOR = 0.93;

/** Mk 2 tumblehome below the waist, shallow elliptical roof above it. */
function shell(b: TransitBuilder, end: number, w: number, h: number) {
  const n = b.level === "Close" ? 22 : b.level === "Medium" ? 12 : 6;

  const arch = Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = (Math.PI * i) / n;

    return [w * Math.cos(a), EAVES + (h - EAVES) * Math.sin(a)];
  });

  const section = (z: number): Vec[] => [
    [0.9 * w, FLOOR, z],
    [w - 0.048, 1.055, z],
    [w - 0.01, 1.19, z],
    [w, 1.34, z],
    ...arch.map(([x, y]): Vec => [x, y, z]),
    [-w, 1.34, z],
    [0.01 - w, 1.19, z],
    [0.048 - w, 1.055, z],
    [-0.9 * w, FLOOR, z],
  ];

  const back = section(-end),
    front = section(end);

  const inside: Vec = [0, 2, 0];
  b.use(NAVY).polygon(inside, front);
  b.polygon(inside, back);

  for (let i = 0; i < front.length; i++) {
    const j = (i + 1) % front.length;
    const roof = Math.min(front[i][1], front[j][1]) >= EAVES;
    b.use(roof ? ROOF : NAVY).quad(
      inside,
      front[i],
      front[j],
      back[j],
      back[i]
    );
  }
}

function vestibule(b: TransitBuilder, s: number, z: number, w: number) {
  const p = b.side(s * w);
  const close = b.level === "Close";

  const l = z - 0.55,
    r = z + 0.55;

  p.rect(RUBBER, l, 1, r, 2.92, 0.012);
  p.rect(NAVY, l + 0.03, 1.025, r - 0.03, 2.905, 0.025);
  p.rect(
    GLASS,
    z - 0.26,
    1.91,
    z + 0.26,
    2.69,
    close ? 0.039 : 0.073,
    0.064,
    WINDOW_GLOW
  );
  p.rect(STEEL, l + 0.03, 1.025, r - 0.03, 1.318, 0.036);
  b.use(STEEL).box([s * (w - 0.18), 0.875, l], [s * (w + 0.064), 0.924, r]);

  b.use(TRIM).box(
    [s * (w - 0.32), 0.72, l + 0.055],
    [s * (w + 0.03), 0.764, r - 0.055]
  );

  for (const u of [l + 0.08, r - 0.08])
    p.rect(TRIM, u - 0.02, 0.754, u + 0.02, 0.88, 0.016);

  if (!close) return;

  // Diagonal conspicuity stripes along the foot of the sliding door.
  const slope = -Math.sign(z) * 0.113;

  for (let i = 0; i < 4; i++) {
    const a = l + 0.03 + i * 0.26 + Math.max(0, -slope);
    p.shape(
      0xf2f2f2,
      [
        [a, 1.025],
        [a + 0.13, 1.025],
        [a + 0.13 + slope, 1.318],
        [a + slope, 1.318],
      ],
      0.042
    );
  }

  p.rect(STEEL, z - 0.19, 1.789, z + 0.19, 1.864, 0.036);
  const jamb = z + Math.sign(z) * 0.665;
  p.rect(TRIM, jamb - 0.062, 1.41, jamb + 0.062, 1.78, 0.017);
  p.disc(STRIPE, jamb, 1.65, 0.04, 0.024, 8);
  p.disc(STEEL, z, 2.979, 0.029, 0.018, 8);
  b.use(TRIM).box(
    [s * (w - 0.013), 2.91, l - 0.06],
    [s * (w + 0.055), 2.937, r + 0.06]
  );
}

function gangway(b: TransitBuilder, z: number, w: number) {
  const dir = Math.sign(z),
    tip = z + (dir * GAP) / 2;

  const close = b.level === "Close";

  const throat: [number, number][] = [
    [-0.625, 0.95],
    [0.625, 0.95],
    [0.625, 2.9],
    [0.51, 3.07],
    [-0.51, 3.07],
    [-0.625, 2.9],
  ];

  b.use(RUBBER).prism(throat, z, tip);
  coupler(b, z);

  if (b.level === "Low") return;

  const end = b.end(z);
  // The hoses hang below the coupler and are visible in silhouette.
  const steps = close ? 10 : 5;
  const n = close ? 6 : 3;

  for (const s of sides) {
    const rings = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const a = Math.PI * t;

      return Array.from({ length: n }, (_, j) => {
        const angle = (2 * Math.PI * j) / n;
        const r = 0.034 * Math.cos(angle);

        return end.at(
          s * (0.5 + (0.206 + r) * Math.cos(a)),
          0.95 - t * 0.37 - (0.476 + r) * Math.sin(a),
          (GAP / 2) * t + 0.034 * Math.sin(angle)
        );
      });
    });

    b.use(RUBBER).loft(rings, { caps: false });
  }

  if (!close) return;

  for (let i = 0; i < 5; i++) {
    const at = z + dir * (0.024 + i * 0.079);
    b.use(0x272727).prism(
      throat.map(([x, y]) => [x * 1.055, y + 0.028]),
      at,
      at + dir * 0.036
    );
  }

  const p = b.end(tip);
  p.rect(TRIM, -0.47, 1.05, 0.47, 2.89, 0.002, 0.07);
  p.rect(0x111111, -0.394, 1.12, 0.394, 2.79, 0.005, 0.045);
  b.sides = 6;

  for (const s of sides) {
    const x = s * (w - 0.17);
    b.use(STRIPE).cylinder(
      end.at(x, 1.45, 0.085),
      end.at(x, 2.58, 0.085),
      0.019
    );

    for (const y of [1.45, 2.58])
      b.cylinder(end.at(x, y, 0), end.at(x, y, 0.089), 0.021);
    b.use(STEEL).box(
      end.at(x - 0.065, 1.7, 0.03),
      end.at(x + 0.065, 1.878, 0.128)
    );
    end.disc(TRIM, x, 1.78, 0.032, 0.13, 8);
  }
}

function underfloor(b: TransitBuilder) {
  b.use(0x232323).box([-0.9, 0.62, -6.16], [0.9, 0.99, 6.16]);

  if (b.level === "Low") return;

  for (const [l, r] of [
    [-5.18, -3.8],
    [-3.61, -1.04],
    [-0.79, 0.99],
    [1.21, 3.18],
  ])
    b.use(l < 0 ? TRIM : 0x4b4b4b).box([-1.065, 0.365, l], [1.065, 0.92, r]);

  const close = b.level === "Close";
  b.sides = close ? 10 : 6;

  for (const s of sides) {
    b.use(0x454545).cylinder(
      [s * 0.822, 0.58, 3.37],
      [s * 0.822, 0.58, 5.5],
      0.204
    );

    if (!close) continue;
    const p = b.side(s * 1.065);

    for (const z of [-4.49, -2.97, -1.68, 0.1, 2.19])
      p.rect(STEEL, z - 0.155, 0.764, z + 0.155, 0.792, 0.008);

    for (let i = 0; i < 6; i++)
      p.rect(RUBBER, -3.45, 0.43 + i * 0.049, -1.19, 0.453 + i * 0.049, 0.009);

    for (const z of [3.54, 5.27])
      b.use(TRIM).cylinder(
        [s * 0.822, 0.58, z],
        [s * 0.822, 0.58, z + 0.075],
        0.221
      );
    b.use(TRIM).cylinder(
      [s * 1.133, 0.837, -5.98],
      [s * 1.133, 0.837, 5.94],
      0.037
    );
  }
}

/** SW3394. The rebuilt SWs have ribbon glazing between single-leaf
 * plug doors, unlike the original individual window openings on the SE. */
export function createCarriageGeometry(
  car: CarSize,
  level: TransitLevel = "Close"
) {
  const end = car.length / 2,
    w = car.width / 2,
    h = car.height;

  const b = new TransitBuilder(level);

  if (level === "Far") {
    // Keep the gangway ends dark. Only the sides carry the window ribbon.
    b.use(NAVY).prism(
      [
        [-1, 0.32],
        [1, 0.32],
        [w, FLOOR],
        [w, EAVES],
        [0.75, h],
        [-0.75, h],
        [-w, EAVES],
        [-w, FLOOR],
      ],
      -end,
      end
    );

    for (const s of sides) {
      const p = b.side(s * w);
      p.rect(GLASS, -end + 0.85, 1.933, end - 0.85, 2.709, 0.057, 0, 0xbebebe);
      p.rect(0xbababa, -end, 2.742, end, EAVES, 0.041);
      p.rect(STRIPE, -end + 1.67, 1.777, end - 1.67, 1.917, 0.041);
    }

    return b.build();
  }

  const close = level === "Close",
    low = level === "Low";

  shell(b, end, w, h);
  const bay = end - 1.67;

  for (const s of sides) {
    const p = b.side(s * w);
    p.rect(STRIPE, -end, 2.927, end, EAVES, low ? 0.041 : 0.009);
    p.rect(0xb3b3b3, -bay, 2.742, bay, 2.927, low ? 0.041 : 0.009);
    p.rect(STRIPE, -bay, 1.777, bay, 1.917, low ? 0.041 : 0.009);
    p.rect(STRIPE, -bay, 1.094, bay, 1.141, 0.004);

    if (!low) p.rect(RUBBER, -bay, 1.917, bay, 2.742, 0.01);
    const pitch = (2 * bay) / 8;

    for (let i = 0; i < 8; i++) {
      const z = -bay + i * pitch;
      p.rect(
        GLASS,
        z + 0.035,
        1.933,
        z + pitch - 0.035,
        2.709,
        close ? 0.021 : 0.057,
        close ? 0.063 : 0,
        WINDOW_GLOW
      );
    }

    for (const dir of sides) {
      const z = dir * (end - 0.97);

      if (low)
        p.rect(GLASS, z - 0.27, 1.91, z + 0.27, 2.69, 0.056, 0, WINDOW_GLOW);
      else vestibule(b, s, z, w);
    }

    if (close) {
      p.label("SW3394", NAVY, -8.01 * s, 1.193, -8.95 * s, 0.238, 0.013);
      p.label("metlink", NAVY, 7.49 * s, 1.26, 5.88 * s, 0.345, 0.013);
      b.use(STEEL).box([s * w, 3.024, -end], [s * (w + 0.026), 3.05, end]);
    }
  }

  for (const dir of sides) {
    gangway(b, dir * end, w);

    if (!low) {
      const z = dir * (end - 1.01);
      b.use(TRIM).box(
        [-0.355, h - 0.028, z - 0.26],
        [0.355, h + 0.049, z + 0.26]
      );
      b.use(STEEL).box(
        [-0.403, h + 0.049, z - 0.3],
        [0.403, h + 0.082, z + 0.3]
      );
    }
  }

  runningGear(b, car.length, false);
  underfloor(b);

  return b.build();
}
