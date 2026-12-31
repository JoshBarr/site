import { type Vec, WINDOW_GLOW } from "../models/builder";
import {
  distantBody,
  GLASS,
  RUBBER,
  section,
  shoulder,
  STEEL,
  TRIM,
  TransitBuilder,
  type TransitLevel,
} from "../models/transit";
import type { CarSize } from "./models";

// The overhead is laid to the contact strip on the FP.
export const PANTOGRAPH_RISE = 1.3;

const MASK = 0x222222,
  BLUE = 0x494949,
  YELLOW = 0xc8c8c8,
  SILVER = 0xa7a7a7;

const sides = [-1, 1];
const panes = [-8.64, -6.76, -1.93, 0, 1.93, 6.64];
const doors = [-4.28, 4.4];
const rake = 0.13;
const eaves = 2.91;

// Only the ramp entrance at the cab end of the low-floor FT is lime.
// The cycle entrance and both FP entrances are navy.
function doorPaint(fp: boolean, z: number) {
  return !fp && z > 0 ? YELLOW : BLUE;
}

function crown(b: TransitBuilder, w: number, h: number) {
  return shoulder(w, h, h - eaves, b.level === "Close" ? 10 : 7);
}

function cab(
  b: TransitBuilder,
  z: number,
  w: number,
  h: number,
  fp: boolean,
  close: boolean
) {
  // The roof turns black over the cab. The lower apron tucks in below
  // the yellow cheeks and the face leans back from the coupler.
  const start = z - 2.1;
  const arch = crown(b, w, h);

  const ring = (at: number, k: number, slope: number, sill = 0.24) =>
    section([
      [w - 0.32, sill],
      [w - 0.12, (sill + 1) / 2],
      [w, 0.98],
      ...arch,
    ]).map(([x, y]): Vec => [k * x, y, at - slope * y]);

  const rings = [ring(start, 1, 0, 0.916), ring(start + 0.73, 1, 0, 0.73)];
  const steps = close ? 6 : 3;

  for (let i = 0; i <= steps; i++) {
    const angle = (i * Math.PI) / (2 * steps);
    rings.push(
      ring(
        z - 0.44 * (1 - Math.sin(angle)),
        0.87 + 0.13 * Math.cos(angle),
        rake
      )
    );
  }

  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i],
      c = rings[i + 1];

    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      const y = Math.min(a[j][1], a[k][1]);
      b.use(y < 0.98 ? SILVER : y >= 3.16 ? MASK : YELLOW).quad(
        [0, 2, start + 0.3],
        a[j],
        a[k],
        c[k],
        c[j]
      );
    }
  }

  const face = b.end(z, rake);
  const last = rings[rings.length - 1];
  b.use(MASK).polygon([0, 2, start], last);

  for (const s of sides)
    face.shape(
      YELLOW,
      [
        [s * 1.195, 0.98],
        [s * 1.195, 2.04],
        [s * 1.17, 1.96],
        [s * 1.1, 1.92],
        [s * 0.34, 1.81],
        [s * 0.34, 0.98],
      ],
      0.004
    );
  face.shape(
    SILVER,
    [
      [-0.91, 0.24],
      [0.91, 0.24],
      [1.2, 0.99],
      [-1.2, 0.99],
    ],
    0.006
  );
  face.rect(RUBBER, -0.39, 1.31, 0.39, 3.11, 0.026, 0.03);
  face.rect(GLASS, -0.31, 1.94, 0.31, 2.96, 0.04, 0.03, 0x222222);
  face.rect(0xcdcdcd, -0.33, 1.15, 0.33, 1.81, 0.05);
  face.rect(RUBBER, -0.81, 3.16, 0.81, 3.46, 0.025, 0.11);
  face.rect(TRIM, -0.31, 3.46, 0.31, 3.74, 0.027, 0.07);

  if (close) {
    face.label("Wellington", RUBBER, -0.49, 3.2, 0.49, 0.19, 0.04);
    face.label(
      fp ? "FP5160" : "FT5246",
      YELLOW,
      -1.08,
      1.36,
      -0.48,
      0.24,
      0.022
    );
  }

  for (const s of sides) {
    const x = s * 0.78;
    face.rect(RUBBER, x - 0.354, 2, x + 0.354, 2.98, 0.035, 0.073);
    face.rect(GLASS, x - 0.33, 2.035, x + 0.33, 2.938, 0.041, 0.055, 0x393939);
    face.disc(0xdfdfdf, s * 0.15, 3.6, 0.096, 0.052, 10);
    face.disc(STEEL, s * 0.66, 3.31, 0.059, 0.043, 8);
    face.disc(RUBBER, s * 0.94, 0.62, 0.145, 0.024);
    face.disc(STEEL, s * 0.94, 0.62, 0.098, 0.039, 10);
    const side = b.side(s * w);
    side.shape(
      SILVER,
      [
        [start, 0.98],
        [start + 1.5, 0.98],
        [start + 1.5, 1.19],
        [start, 2.24],
      ],
      0.006
    );
    side.shape(
      MASK,
      [
        [start, 1.67],
        [start + 0.7, 2.07],
        [start + 0.78, 2.14],
        [start + 0.825, 2.23],
        [start + 0.973, 2.91],
        [start + 0.968, 2.997],
        [start + 0.928, 3.05],
        [start + 0.85, 3.08],
        [start, 3.08],
      ],
      0.012
    );
    side.rect(RUBBER, start + 0.12, 2.28, start + 0.74, 2.92, 0.022, 0.055);

    side.rect(
      GLASS,
      start + 0.16,
      2.32,
      start + 0.7,
      2.88,
      0.027,
      0.035,
      0x393939
    );

    if (!close) {
      // Keep the profile of the emergency door rails against the sky.
      b.use(STEEL).cylinder(
        face.at(s * 0.39, 1.79, 0.12),
        face.at(s * 0.39, 3.06, 0.12),
        0.018
      );
      continue;
    }

    side.shape(
      BLUE,
      [
        [start, 1.34],
        [start + 1.24, 1.34],
        [start, 1.57],
      ],
      0.02
    );
    b.sides = 6;

    const rod = (
      u: number,
      v: number,
      a: number,
      c: number,
      d: number,
      r: number,
      color: number
    ) => {
      b.use(color).cylinder(face.at(s * u, v, d), face.at(s * a, c, d), r);
    };

    rod(0.39, 1.86, 0.39, 3.06, 0.12, 0.018, SILVER);
    rod(0.39, 1.86, 0.41, 1.81, 0.12, 0.019, SILVER);
    rod(0.41, 1.81, 0.46, 1.79, 0.12, 0.019, SILVER);
    rod(0.46, 1.79, 1.12, 1.79, 0.12, 0.018, SILVER);

    for (const [u, v] of [
      [0.39, 3.06],
      [1.12, 1.79],
      [0.39, 1.98],
    ]) {
      b.use(STEEL).cylinder(
        face.at(s * u, v, 0),
        face.at(s * u, v, 0.125),
        0.032
      );
    }

    rod(0.98, 3.04, 0.49, 2.24, 0.074, 0.016, RUBBER);
    rod(0.5, 2.06, 0.5, 2.79, 0.08, 0.019, RUBBER);

    if (s > 0)
      for (const y of [1.52, 1.98]) rod(-0.39, y, 0.39, y, 0.12, 0.018, STEEL);
  }

  // Hinged step, anticlimber, plough and exposed coupling.
  b.use(YELLOW).prism(
    section([[0.54, 1.06], ...shoulder(0.54, 1.23, 0.12, close ? 4 : 1)]),
    z - 0.21,
    z + 0.14
  );
  b.use(TRIM).prism(
    [
      [-0.72, 0.11],
      [0.72, 0.11],
      [0.84, 0.92],
      [-0.84, 0.92],
    ],
    z - 0.65,
    z + 0.01
  );
  b.use(RUBBER).box([-0.39, 0.45, z], [0.39, 0.85, z + (close ? 0.31 : 0.39)]);

  b.use(BLUE).box([-0.8, 0.15, z], [0.8, 0.26, z + 0.06]);

  if (close) {
    b.use(STEEL).box([-0.47, 0.85, z + 0.03], [0.47, 0.893, z + 0.32]);
    b.use(STEEL).box([-0.33, 0.5, z + 0.28], [0.33, 0.82, z + 0.322]);
    b.sides = 10;

    for (const s of sides)
      b.use(RUBBER).cylinder(
        [s * 0.15, 0.64, z + 0.32],
        [s * 0.15, 0.64, z + 0.39],
        0.121
      );
  }
}

function runningGear(b: TransitBuilder, end: number, close: boolean) {
  b.use(TRIM).box([-1, 0.44, -end + 4.7], [1, 0.98, end - 4.7]);

  for (let i = 0; i < 5; i++) {
    const z = -5.4 + i * 2.12;
    b.use(i % 2 ? 0x686868 : BLUE).box(
      [-1.13, 0.36, z],
      [1.13, 0.94, z + 1.94]
    );

    if (close)
      for (const s of sides)
        for (let j = 0; j < 4; j++)
          b.side(s * 1.13).rect(
            TRIM,
            z + 0.18,
            0.48 + j * 0.092,
            z + 0.88,
            0.52 + j * 0.092,
            0.006
          );
  }

  for (const z of [-end + 2.62, end - 3.32]) {
    b.use(RUBBER).box([-0.8, 0.34, z - 1.55], [0.8, 0.91, z + 1.55]);

    for (const s of sides) {
      b.use(TRIM).box([s * 0.76, 0.4, z - 1.57], [s * 1.07, 0.71, z + 1.57]);

      for (const a of [-1.05, 1.05]) {
        const at = z + a;
        b.sides = close ? 14 : 10;
        b.use(0x242424).cylinder(
          [s * 0.45, 0.43, at],
          [s * 0.64, 0.43, at],
          0.43
        );

        if (!close) {
          b.side(s * 1.14).disc(TRIM, at, 0.46, 0.205, 0, 8);
          continue;
        }

        b.use(0x414141).cylinder(
          [s * 0.84, 0.46, at],
          [s * 1.14, 0.46, at],
          0.205
        );
        const plate = b.side(s * 1.14);
        plate.disc(RUBBER, at, 0.46, 0.151, 0.008);
        plate.disc(0x656565, at, 0.46, 0.088, 0.015);
        b.sides = 8;
        const spring = at - a * 0.42;
        b.use(RUBBER).cylinder(
          [s * 1.03, 0.38, spring],
          [s * 1.03, 0.92, spring],
          0.135
        );

        for (let j = 0; j < 5; j++) {
          const y = 0.43 + 0.09 * j;
          b.use(0x595959).cylinder(
            [s * 1.03, y, spring],
            [s * 1.03, y + 0.047, spring],
            0.153
          );
        }
      }
    }
  }
}

function roof(b: TransitBuilder, h: number, fp: boolean, close: boolean) {
  for (const z of [-4.45, 4.26]) {
    b.use(STEEL).housing(z, 1.75, 0.86, h - 0.11, h + 0.13);

    if (!close) {
      for (const s of sides)
        b.roof(h + 0.13).disc(0x686868, 0, z + s * 0.71, 0.5, 0.018, 8);
      continue;
    }

    const p = b.roof(h + 0.13);

    for (const s of sides) {
      p.disc(BLUE, 0, z + s * 0.71, 0.53, 0.006, 20);
      p.disc(TRIM, 0, z + s * 0.71, 0.41, 0.01, 20);

      for (let j = -4; j <= 4; j++) {
        p.rect(
          STEEL,
          -0.42,
          z + s * 0.71 + j * 0.085,
          0.42,
          z + s * 0.71 + j * 0.085 + 0.027,
          0.018
        );
      }
    }
  }

  if (close) {
    for (const x of [-0.51, -0.28, 0, 0.28, 0.51])
      b.use(STEEL).box(
        [x - 0.015, h - 0.02, -10.25],
        [x + 0.015, h + 0.017, 8.16]
      );
  }

  for (const z of [-0.9, 7.39])
    b.use(STEEL).box([-0.55, h - 0.03, z - 0.4], [0.55, h + 0.066, z + 0.4]);

  if (!fp) return;
  const y = h + PANTOGRAPH_RISE;
  const z = -8.25;
  b.sides = 6;
  b.use(BLUE).box([-0.68, h - 0.06, z - 0.95], [0.68, h + 0.13, z + 0.91]);

  for (const s of sides) {
    const elbow: Vec = [s * 0.16, h + 0.73, z + 1.04];
    b.use(TRIM).cylinder([s * 0.35, h + 0.12, z - 0.77], elbow, 0.045);
    b.cylinder(elbow, [s * 0.37, y - 0.06, z - 0.45], 0.035);
  }

  b.use(TRIM).box([-0.88, y - 0.069, z - 0.49], [0.88, y, z - 0.41]);
}

export function createMatangiGeometry(
  car: CarSize,
  fp: boolean,
  level: TransitLevel = "Close"
) {
  const { length, width, height: h } = car;

  const w = width / 2,
    end = length / 2;

  if (level === "Low") {
    const b = new TransitBuilder();
    b.use(SILVER).prism(
      [
        [-w, 0.92],
        [w, 0.92],
        [w, 3.15],
        [w - 0.48, h],
        [-w + 0.48, h],
        [-w, 3.15],
      ],
      -end,
      end - 0.31
    );
    b.use(TRIM).box([-1.1, 0.36, -end + 1], [1.1, 0.96, end - 1.7]);
    b.use(TRIM).box([-0.8, 0.14, end - 0.9], [0.8, 1, end + 0.26]);

    for (const z of [-end + 2.62, end - 3.32])
      for (const a of [-1.05, 1.05])
        for (const s of sides)
          b.side(s * 0.64).disc(RUBBER, z + a, 0.43, 0.43, 0, 8);
    b.use(TRIM).box([-1.08, 0.99, -end - 0.4], [1.08, 3.37, -end]);
    const face = b.end(end - 0.3);
    face.rect(MASK, -1.18, 1.85, 1.18, 3.53, 0.02, 0.26);
    face.rect(GLASS, -1.1, 2.05, 1.1, 2.94, 0.046, 0, 0x333333);

    for (const s of sides) {
      const p = b.side(s * w);
      p.rect(BLUE, -end, 0.93, end - 0.31, 1.21, 0.047);
      p.rect(BLUE, -end, 2.9, end - 2, 3.22, 0.047);
      p.rect(BLUE, -end, 1.34, end - 1.25, 1.57, 0.036);
      p.rect(MASK, end - 2.1, 2.99, end - 0.32, 3.29, 0.047);

      for (const z of panes)
        p.rect(GLASS, z - 0.84, 1.88, z + 0.84, 2.77, 0.058, 0, WINDOW_GLOW);

      for (const z of doors) {
        p.rect(doorPaint(fp, z), z - 0.74, fp ? 1 : 0.73, z + 0.74, 2.91, 0.05);
        p.rect(GLASS, z - 0.56, 1.81, z + 0.56, 2.74, 0.1, 0, 0xababab);
      }

      p.rect(MASK, end - 2.17, 1.98, end - 1.15, 3.08, 0.049);
    }

    for (const z of [-4.45, 4.26])
      b.use(STEEL).box([-0.74, h - 0.06, z - 1.75], [0.74, h + 0.13, z + 1.75]);

    if (fp) {
      b.sides = 4;
      const y = h + PANTOGRAPH_RISE;
      b.use(TRIM).cylinder([0, h, -9], [0, h + 0.73, -7.21], 0.054);
      b.cylinder([0, h + 0.73, -7.21], [0, y - 0.04, -8.7], 0.043);
      b.box([-0.88, y - 0.069, -8.74], [0.88, y, -8.66]);
    }

    return b.build();
  }

  if (level === "Far") {
    return distantBody(length, [
      [0.33, w - 0.28, TRIM],
      [1.12, w, 0x949494],
      [1.92, w, 0x565656, 0x989898],
      [2.76, w, BLUE],
      [3.17, w, STEEL],
      [h + 0.04, w - 0.53, STEEL],
    ]).build();
  }

  const close = level === "Close";
  const b = new TransitBuilder(level);
  const start = end - 2.1;
  const profile = section([[w - 0.09, 0.92], [w, 1.19], ...crown(b, w, h)]);
  const ring = (z: number) => profile.map(([x, y]): Vec => [x, y, z]);

  const back = ring(-end),
    front = ring(start);

  const inside: Vec = [0, 2, 0];
  b.use(SILVER).polygon(inside, back);
  b.polygon(inside, front);

  for (let i = 0; i < profile.length; i++) {
    const j = (i + 1) % profile.length;
    const y = Math.min(profile[i][1], profile[j][1]);
    b.use(y >= eaves && y < 3.25 ? BLUE : SILVER).quad(
      inside,
      back[i],
      front[i],
      front[j],
      back[j]
    );
  }

  for (const s of sides) {
    const p = b.side(s * w);
    p.rect(BLUE, -end, 0.94, start, 1.17, 0.005);
    p.rect(BLUE, -end, 1.34, start, 1.57, 0.006);
    p.rect(0xe8e8e8, -end, 1.42, start, 1.48, 0.011);

    for (const z of panes) {
      p.rect(RUBBER, z - 0.86, 1.85, z + 0.86, 2.8, 0.012, close ? 0.105 : 0);
      p.rect(
        GLASS,
        z - 0.812,
        1.9,
        z + 0.812,
        2.75,
        close ? 0.019 : 0.053,
        close ? 0.086 : 0,
        WINDOW_GLOW
      );
    }

    for (const z of doors) {
      const sill = fp ? 1 : 0.73;
      p.rect(TRIM, z - 0.78, sill - 0.02, z + 0.78, 2.91, 0.022, 0.048);

      for (const k of sides) {
        const a = z + k * 0.37;
        p.rect(
          doorPaint(fp, z),
          a - 0.35,
          sill + 0.04,
          a + 0.35,
          2.882,
          0.028,
          0.037
        );
        p.rect(RUBBER, a - 0.273, 1.77, a + 0.273, 2.778, 0.034, 0.06);
        p.rect(
          GLASS,
          a - 0.237,
          1.81,
          a + 0.237,
          2.738,
          0.039,
          0.045,
          WINDOW_GLOW
        );
      }

      b.use(STEEL).box(
        [s * (w - 0.12), sill - 0.063, z - 0.82],
        [s * (w + 0.081), sill + 0.007, z + 0.82]
      );

      if (close) {
        const x = z - 0.97;
        p.rect(STEEL, x - 0.067, 1.29, x + 0.067, 1.76, 0.018, 0.025);
        p.disc(TRIM, x, 1.65, 0.045, 0.024, 8);

        if (!fp) {
          const a = z + Math.sign(z) * 0.99;
          p.label(
            z > 0 ? "access" : "cycle",
            SILVER,
            a + s * 0.19,
            2.04,
            a - s * 0.19,
            0.42,
            0.016
          );
        }
      }
    }

    if (close) {
      p.label(
        fp ? "FP5160" : "FT5246",
        SILVER,
        7.86 + s * 0.32,
        1.9,
        7.86 - s * 0.32,
        0.21,
        0.016
      );

      for (const z of [-7.71, 6.76]) {
        p.rect(TRIM, z - 1.31, 1.32, z + 1.31, 1.61, 0.014, 0.087);
        p.label("metlink", TRIM, z + s * 0.5, 1.35, z - s * 0.5, 0.23, 0.017);
      }
    }
  }

  b.use(TRIM).box([-1.08, 0.99, -end - 0.4], [1.08, 3.37, -end]);

  if (close)
    for (let i = 0; i < 5; i++) {
      const z = -end - 0.08 * i;
      b.use(BLUE).box([-1.12, 0.96, z - 0.053], [1.12, 3.42, z]);
    }

  cab(b, end, w, h, fp, close);
  runningGear(b, end, close);
  roof(b, h, fp, close);

  return b.build();
}
