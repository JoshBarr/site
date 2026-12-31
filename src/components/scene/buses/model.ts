import { BufferAttribute } from "three/webgpu";
import { type Vec, WINDOW_GLOW } from "../models/builder";
import {
  distantBody,
  GLASS,
  type Panel,
  roundedRect,
  RUBBER,
  section,
  shoulder,
  STEEL,
  TRIM,
  TransitBuilder,
  type TransitLevel,
} from "../models/transit";
import { FRONT_WIDE, REAR_FROM, REAR_WIDE, SIGN_ROWS } from "./sign";

// +z forward, +x at the kerb. Keep the same envelope for following,
// spacing, traffic and rendering. The feed gives a route, not a chassis.
export const BUS = { length: 12.5, width: 2.5, height: 3.2, tint: 0xa7a7a7 };
export const busAxles = [-3.8, -2.24, 3.52];
export const airportBus = (route: string) => route === "AX";

const FLOOR = 0.24,
  WAIST = 1.29,
  SKIRT = 0.63;

const YELLOW = 0xcacaca,
  LIGHT = 0xededed,
  BLACK = 0x111111;

const PITCH = 2 / FRONT_WIDE;
const rake = 0.049;

// Wheel openings are in the skirt itself. The tyres sit behind the
// rolled edges, with the front and tag axle showing their hub caps.
function skirt(
  b: TransitBuilder,
  s: number,
  w: number,
  start: number,
  finish: number,
  axles: number[],
  paint: number,
  base: number,
  close: boolean
) {
  const p = b.side(s * w);
  const radius = 0.555;
  let from = start;

  const panel = (a: number, c: number) => {
    p.rect(base, a, FLOOR, c, SKIRT);
    p.rect(paint, a, SKIRT, c, WAIST);
  };

  for (const z of axles) {
    panel(from, z - radius);
    from = z + radius;

    for (const k of [-1, 1]) {
      const l = z + k * radius,
        r = z + k * Math.sqrt(radius ** 2 - (SKIRT - 0.48) ** 2);

      p.shape(base, [
        [l, 0.48],
        [l, SKIRT],
        [r, SKIRT],
      ]);
    }

    const segments = close ? 16 : 8;
    const offset = Math.asin((SKIRT - 0.48) / radius);

    const at = (i: number, r: number): [number, number] => {
      const a = offset + (i * (Math.PI - 2 * offset)) / segments;

      return [z + r * Math.cos(a), 0.48 + r * Math.sin(a)];
    };

    for (let i = 0; i < segments; i++) {
      const a = at(i, radius),
        c = at(i + 1, radius);

      p.shape(paint, [a, c, [c[0], WAIST], [a[0], WAIST]]);

      if (close)
        p.shape(
          LIGHT,
          [a, c, at(i + 1, radius + 0.025), at(i, radius + 0.025)],
          0.005
        );
    }

    for (const k of [-1, 1]) {
      const l = z + k * radius,
        r = z + k * Math.sqrt(radius ** 2 - (SKIRT - 0.48) ** 2);

      p.rect(paint, l, SKIRT, r, WAIST);
    }

    b.sides = close ? 24 : 12;
    b.use(RUBBER).cylinder(
      [s * (w - 0.42), 0.48, z],
      [s * (w - 0.032), 0.48, z],
      0.48 / Math.cos(Math.PI / b.sides)
    );
    const wheel = b.side(s * (w - 0.032));
    wheel.disc(STEEL, z, 0.48, 0.29, 0.005, close ? 20 : 8);

    if (close) {
      wheel.disc(0x656565, z, 0.48, 0.24, 0.009, 20);
      wheel.disc(z === axles[1] ? STEEL : TRIM, z, 0.48, 0.157, 0.014, 16);

      for (let i = 0; i < 10; i++) {
        const a = (2 * Math.PI * i) / 10;
        wheel.disc(
          RUBBER,
          z + 0.201 * Math.cos(a),
          0.48 + 0.201 * Math.sin(a),
          0.029,
          0.016,
          6
        );
      }
    }
  }

  panel(from, finish);
}

// White aircraft and dashed flight paths on the Airport Express wrap.
function aircraft(p: Panel, z: number, y: number, size: number, angle: number) {
  const a = size * Math.cos(angle),
    b = size * Math.sin(angle);

  for (const s of [-1, 1]) {
    for (const outline of [
      [
        [0, 0.5],
        [0.054, 0.37],
        [0.054, -0.35],
        [0, -0.49],
      ],
      [
        [0.03, 0.21],
        [0.47, -0.08],
        [0.47, -0.16],
        [0.03, -0.025],
      ],
      [
        [0.03, -0.29],
        [0.18, -0.4],
        [0.18, -0.46],
        [0.03, -0.41],
      ],
    ])
      p.shape(
        LIGHT,
        outline.map(([x, v]) => [z + s * x * a + v * b, y + v * a - s * x * b]),
        0.014
      );
  }
}

function windows(
  b: TransitBuilder,
  s: number,
  w: number,
  end: number,
  h: number,
  ax: boolean,
  close: boolean,
  paint: number,
  low: boolean
) {
  const p = b.side(s * w);
  const top = h - 0.24;
  // The thin gap to the black surround disappears in the depth buffer
  // near the 80 px cut. Separate those planes on the smaller meshes.
  const depth = close ? 0.011 : 0.045;

  for (const [l, r] of [
    [-5.96, -5.27],
    [-5.18, -4.55],
    [-4.46, -3.2],
    [-3.11, -1.91],
    [-1.82, -0.85],
    [0.81, 2.3],
    [2.39, 3.86],
  ]) {
    const bottom = l < 0 ? 1.66 : 1.36;
    const t = l > 2.3 && s > 0 ? 2.06 : 2.48;
    p.rect(GLASS, l, bottom, r, t, depth, close ? 0.038 : 0, WINDOW_GLOW);
  }

  for (const z of [0, 4.92]) {
    if (s < 0) {
      p.rect(GLASS, z - 0.71, 1.36, z + 0.72, 2.48, depth, 0.03, WINDOW_GLOW);
      continue;
    }

    if (low) continue;
    p.rect(TRIM, z - 0.72, FLOOR, z + 0.72, 2.57, 0.017, 0.033);

    for (const k of [-1, 1]) {
      const a = z + k * 0.342;
      p.rect(BLACK, a - 0.32, 0.29, a + 0.32, 2.51, 0.022);
      p.rect(GLASS, a - 0.27, 0.39, a + 0.27, 2.44, 0.027, 0.022, WINDOW_GLOW);

      if (close) p.rect(STEEL, a - 0.263, 1.29, a + 0.263, 1.335, 0.032);
    }

    b.use(STEEL).box([w - 0.07, FLOOR, z - 0.7], [w + 0.053, 0.281, z + 0.7]);
  }

  p.rect(0x282828, -end + 0.19, WAIST, -4.51, 1.87, close ? 0.024 : 0.06, 0.09);

  if (!close) return;
  p.label(
    "metlink",
    0x282828,
    -5.28 + s * 0.678,
    1.38,
    -5.28 - s * 0.678,
    0.36,
    0.029
  );
  p.label(
    "metlink.org.nz   0800 801 700",
    paint,
    4.81 + s * 0.98,
    top + 0.014,
    4.81 - s * 0.98,
    0.096,
    0.007
  );

  for (let j = 0; j < 9; j++) {
    const a = -5.81 + 0.069 * j;
    p.rect(TRIM, a, 0.52, a + 0.03, 0.99, 0.007);
  }

  for (const z of [-5.95, -2.96, -1.68, 1.56, 4.09])
    p.rect(LIGHT, z - 0.06, 0.627, z + 0.06, 0.664, 0.01, 0.009);

  if (ax) {
    p.shape(
      LIGHT,
      [
        [-0.74, WAIST],
        [-0.74, 0.58],
        [-1.62, FLOOR],
        [-1.62, 0.92],
      ],
      0.006
    );
    p.shape(
      LIGHT,
      [
        [-0.74, WAIST],
        [-1.62, 0.92],
        [-2.52, WAIST],
      ],
      0.006
    );
    aircraft(p, 1.28, 0.93, 0.46, 0);
    aircraft(p, 2.41, 1.04, 0.55, 0.97);
    aircraft(p, -2.92, 0.96, 0.46, -1.14);

    for (let i = 0; i < 3; i++)
      p.rect(LIGHT, 1.27, 0.3 + i * 0.13, 1.29, 0.375 + i * 0.13, 0.013);

    for (const a of [-3.88, -0.76, 2.84])
      aircraft(p, a, 2.74, 0.275, (s * Math.PI) / 2);

    for (let a = -4.44; a < 2.6; a += 0.205)
      p.rect(LIGHT, a, 2.73, a + 0.108, 2.745, 0.013);
  }
}

// Roll the sides and the cant rail into each end. The top of the
// windscreen sits further back than the bumper.
function endCap(b: TransitBuilder, z: number, w: number, h: number) {
  const front = z > 0;
  const run = front ? 0.38 : 0.18;
  const steps = b.level === "Close" ? 6 : 3;

  const rings = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i * Math.PI) / (2 * steps);
    const turn = 1 - Math.cos(angle);
    const x = w - (front ? 0.125 : 0.105) * turn;
    const top = h - 0.09 * turn;

    const profile = section([
      [x - 0.025, FLOOR],
      [x, 0.39],
      ...shoulder(x, top, top - (h - 0.17), steps),
    ]);

    return profile.map(([u, y]): Vec => {
      const depth = run - (front ? rake * y : 0);

      return [u, y, z + Math.sign(z) * (depth * Math.sin(angle) - run)];
    });
  });

  b.use(YELLOW).loft(rings, { caps: false });
  b.polygon([0, 1, 0], rings[steps]);
}

function nose(
  b: TransitBuilder,
  end: number,
  w: number,
  h: number,
  close: boolean
) {
  endCap(b, end, w, h);
  const p = b.end(end, rake);
  p.shape(
    BLACK,
    section([
      [0.64, 1.045],
      [0.94, 1.092],
      [1.05, 1.176],
      [1.12, 1.3],
      ...shoulder(1.12, h - 0.19, 0.074, close ? 4 : 1),
    ]),
    0.007
  );
  p.shape(
    GLASS,
    [
      [-1.088, 1.38],
      [-1.073, 1.31],
      [-0.97, 1.18],
      [-0.9, 1.14],
      [-0.67, 1.113],
      [0.67, 1.113],
      [0.9, 1.14],
      [0.97, 1.18],
      [1.073, 1.31],
      [1.088, 1.38],
      [1.088, 2.66],
      [-1.088, 2.66],
    ],
    0.014,
    0x746e60
  );
  p.rect(TRIM, -0.77, 0.55, 0.77, 0.705, 0.013, 0.073);

  for (const s of [-1, 1]) {
    // Swept-back lens, nested rim and individual projectors.
    const lamp = (color: number, scale: number, d: number) => {
      const outline = [
        [0.72, 0.515],
        [0.965, 0.599],
        [1.008, 0.635],
        [1.036, 0.683],
        [1.094, 0.998],
        [0.931, 0.95],
        [0.892, 0.917],
      ];

      p.shape(
        color,
        outline.map(([x, y]) => [
          s * (0.94 + (x - 0.94) * scale),
          0.761 + (y - 0.761) * scale,
        ]),
        d
      );
    };

    lamp(RUBBER, 1, 0.015);
    lamp(LIGHT, 0.84, 0.02);
    b.sides = close ? 6 : 4;

    if (close) {
      lamp(TRIM, 0.69, 0.024);
      p.disc(STEEL, s * 0.924, 0.7, 0.043, 0.03, 10);
      p.disc(LIGHT, s * 0.977, 0.836, 0.041, 0.03, 10);
      p.disc(STEEL, s * 0.96, 0.397, 0.058, 0.02, 10);
      b.use(TRIM).cylinder(
        p.at(s * 0.87, 1.05, 0.06),
        p.at(s * 0.15, 1.37, 0.06),
        0.019
      );
      b.use(RUBBER).cylinder(
        p.at(s * 0.85, 1.21, 0.084),
        p.at(s * 0.08, 1.34, 0.084),
        0.018
      );
    }

    const x = s * (w + 0.14);
    b.use(TRIM).cylinder(
      [s * 1.18, 2.67, end - 0.31],
      [x, 2.67, end + 0.071],
      0.022
    );
    b.cylinder([x, 2.67, end + 0.071], [x, 2.39, end + 0.071], 0.021);

    if (close) {
      const outline = (k: number, d: number) =>
        roundedRect(-0.096, -0.168, 0.096, 0.168, 0.04, 3).map(
          ([u, v]): Vec => [x + u * k, 2.3 + v * k, end + d]
        );

      b.use(YELLOW).loft([
        outline(1, 0.03),
        outline(1, 0.098),
        outline(0.94, 0.123),
      ]);
      b.use(GLASS).polygon([x, 2.3, end + 0.08], outline(0.88, 0.027));
    } else
      b.use(YELLOW).box(
        [x - 0.096, 2.132, end + 0.03],
        [x + 0.096, 2.468, end + 0.123]
      );
    b.use(STEEL).cylinder(
      [s * 0.357, 0.386, end + 0.189],
      [s * 0.357, 1.064, end + 0.189],
      0.019
    );
    b.use(TRIM).box(
      [s * 0.34, 0.32, end - 0.024],
      [s * 0.39, 0.42, end + 0.214]
    );
  }

  for (const y of [0.558, 0.93])
    b.use(RUBBER).box(
      [-0.694, y, end + 0.072],
      [0.694, y + 0.052, end + 0.185]
    );

  if (close) {
    p.label("access", YELLOW, 0.99, 1.006, 1.128, 0.14, 0.035);
    b.use(STEEL).cylinder(
      [-0.357, 1.064, end + 0.189],
      [0.357, 1.064, end + 0.189],
      0.019
    );
    p.label("NQY775", LIGHT, 0.655, 0.343, 1.04, 0.13, 0.031);
  }
}

export function createBusGeometry(
  { length, width, height: h, tint }: typeof BUS,
  ax = false,
  level: TransitLevel = "Close"
) {
  const w = width / 2,
    end = length / 2,
    paint = ax ? 0x838383 : tint,
    base = ax ? paint : 0x393939;

  const axles = busAxles;

  if (level === "Far") {
    const b = distantBody(length, [
      [FLOOR, w, base],
      [SKIRT, w, paint],
      [1.47, w, GLASS, 0xadadad],
      [2.46, w, 0x222222],
      [h - 0.24, w, paint],
      [h + (ax ? 0.12 : 0.06), w - 0.19, paint],
    ]);

    return b.build();
  }

  const close = level === "Close";
  const b = new TransitBuilder(level);

  const l = -end + 0.18,
    r = end - 0.38;

  const low = level === "Low";
  b.use(BLACK).box([-w, WAIST, l], [w, h - 0.24, r]);
  b.use(paint).prism(
    section([[w, h - 0.24], ...shoulder(w, h, 0.17, close ? 6 : low ? 2 : 3)]),
    l,
    r
  );
  b.use(TRIM).box([0.39 - w, FLOOR, l], [w - 0.39, WAIST, r]);

  if (low) b.use(YELLOW).box([-0.97 * w, FLOOR, -end], [0.97 * w, h - 0.08, l]);
  else endCap(b, -end, w, h);

  for (const s of [-1, 1]) {
    if (low) {
      const p = b.side(s * w);
      p.rect(base, l, FLOOR, r, SKIRT);
      p.rect(paint, l, SKIRT, r, WAIST);

      for (const z of axles) p.disc(RUBBER, z, 0.48, 0.48, 0.04, 8);

      if (s > 0)
        for (const z of [0, 4.92]) {
          p.rect(TRIM, z - 0.71, FLOOR, z + 0.71, WAIST, 0.04);
          p.rect(GLASS, z - 0.58, 1.28, z + 0.58, 2.45, 0.06, 0, WINDOW_GLOW);
        }
    } else skirt(b, s, w, l, r, axles, paint, base, close);
    windows(b, s, w, end, h, ax, close, paint, low);
  }

  if (low) {
    b.use(YELLOW).box([-w, FLOOR, r], [w, h, end - 0.08]);
    b.end(end).rect(GLASS, -1.12, 1.06, 1.12, 2.92, 0, 0, 0x747474);
    b.use(TRIM).box([-0.68, 0.56, end], [0.68, 0.96, end + 0.18]);

    for (const s of [-1, 1])
      b.use(TRIM).box([s * w, 2.14, end - 0.08], [s * 1.47, 2.58, end + 0.12]);
  } else nose(b, end, w, h, close);
  const rear = b.end(-end);
  rear.rect(BLACK, -1.14, 1.62, 1.14, h - 0.27, 0.007, 0.08);
  rear.rect(GLASS, -1.04, 1.77, 1.04, h - 0.68, 0.014, 0.035, WINDOW_GLOW);
  rear.rect(TRIM, -0.85, 0.54, 0.85, 1.32, 0.01, 0.044);

  if (close) {
    for (let j = 0; j < 10; j++)
      rear.rect(0x646464, -0.8, 0.58 + j * 0.072, 0.8, 0.607 + j * 0.072, 0.02);

    for (const s of [-1, 1])
      for (const y of [0.59, 0.81, 1.03])
        rear.disc(TRIM, s * 1.022, y, 0.089, 0.02);
  }

  for (const z of ax ? [-4.5, -1.36, 1.12, 3.78] : [-4.16, 2.8]) {
    const a = ax ? 1.09 : 1.435;
    const y = h + (ax ? 0.27 : 0.148);

    b.use(paint).housing(z, a, 0.91, h - 0.018, y);

    if (!close) {
      if (!low)
        for (const k of [-1, 1])
          b.roof(y).disc(0x606060, 0, z + k * a * 0.49, 0.42, 0.014, 8);
      continue;
    }

    const p = b.roof(y);

    for (const k of [-1, 1]) {
      p.disc(TRIM, 0, z + k * a * 0.49, 0.42, 0.006, 18);
      p.disc(STEEL, 0, z + k * a * 0.49, 0.145, 0.009);

      for (let j = -3; j <= 3; j++)
        p.rect(
          paint,
          -0.41,
          z + k * a * 0.49 + j * 0.111,
          0.41,
          z + k * a * 0.49 + j * 0.111 + 0.033,
          0.014
        );
    }
  }

  if (low) return b.build();

  // The kerb display repeats the front band at half pitch. Left to
  // right runs towards -x on the back and -z on the kerb side.
  const signs = [
    {
      p: b.end(end, rake),
      u: -1,
      y: h - 0.211,
      left: 0,
      wide: FRONT_WIDE,
      pitch: PITCH,
      side: false,
    },
    {
      p: rear,
      u: w * 0.7,
      y: h - 0.39,
      left: REAR_FROM,
      wide: -REAR_WIDE,
      pitch: PITCH,
      side: false,
    },
    {
      p: b.side(w),
      u: 3.625,
      y: 2.34,
      left: 0,
      wide: -FRONT_WIDE,
      pitch: PITCH / 2,
      side: true,
    },
  ];

  const first = b.size;

  for (const { p, u, y, wide, pitch } of signs)
    p.rect(BLACK, u, y - SIGN_ROWS * pitch, u + wide * pitch, y, 0.027);
  const geometry = b.build();
  const position = geometry.getAttribute("position");
  const lamp = new BufferAttribute(new Float32Array(position.count * 3), 3);
  signs.forEach(({ u, y, left, pitch, side }, k) => {
    for (let i = first + k * 6; i < first + (k + 1) * 6; i++) {
      const across = side ? position.getZ(i) : position.getX(i);
      lamp.setXYZ(
        i,
        left + Math.abs(across - u) / pitch,
        (y - position.getY(i)) / pitch,
        1
      );
    }
  });
  geometry.setAttribute("lamp", lamp);

  return geometry;
}
