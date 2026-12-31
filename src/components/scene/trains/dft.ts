import type { Vec } from "../models/builder";
import {
  GLASS,
  RUBBER,
  section,
  shoulder,
  STEEL,
  TRIM,
  TransitBuilder,
  type TransitLevel,
} from "../models/transit";
import { coupler, runningGear, sides } from "./hauled";
import type { CarSize } from "./models";

// DFT7295 in the two-tone KiwiRail scheme. Stations measured along the
// body from the centre, short hood towards +z (KiwiRail CS4.12, fig. 4.3).
const YELLOW = 0xb8b8b8,
  RED = 0x626262,
  GREY = 0x484848,
  LIGHT = 0xe1e1e1;

const DECK = 1.592,
  CAB = 7.12,
  BACK = 5.13,
  HOOD = 0.828;

const CAB_GLOW = 0x444444;
const BROW = CAB + 0.152;
export const DFT_HEADLIGHT = { z: BROW + 0.037, y: 3.547 };

function cab(b: TransitBuilder, w: number, h: number) {
  const close = b.level === "Close";
  const side = w - 0.036;

  const outline = section([
    [side, DECK],
    [side, 3.206],
    [side - 0.032, 3.285],
    [side - 0.434, h - 0.066],
    [side - 0.538, h - 0.038],
  ]);

  b.use(YELLOW).prism(outline, BACK, CAB);
  // The brow overhangs both the front screens and the sliding side glass.
  b.use(YELLOW).prism(
    section([
      [w, 3.235],
      [w, 3.31],
      [w - 0.461, h - 0.014],
      [w - 0.557, h],
    ]),
    BACK - 0.058,
    BROW
  );
  const p = b.end(CAB);
  p.rect(RUBBER, -0.61, 2.776, 0.61, 3.234, 0.016, 0.033);
  p.rect(
    GLASS,
    -0.579,
    2.816,
    0.579,
    3.196,
    close ? 0.025 : 0.055,
    0,
    CAB_GLOW
  );

  const brow = b.end(BROW);
  brow.rect(GREY, -0.155, 3.29, 0.155, h - 0.004, 0.009, 0.086);

  for (const y of [DFT_HEADLIGHT.y - 0.13, DFT_HEADLIGHT.y + 0.13]) {
    brow.disc(TRIM, 0, y, 0.116, 0.018, close ? 16 : 8);
    brow.disc(LIGHT, 0, y, 0.089, 0.037, close ? 16 : 8);
  }

  for (const s of sides) {
    const x = s * 0.943;
    p.rect(RUBBER, x - 0.292, 2.495, x + 0.292, 3.238, 0.016, 0.09);
    p.rect(
      GLASS,
      x - 0.26,
      2.53,
      x + 0.26,
      3.201,
      close ? 0.026 : 0.053,
      0.062,
      CAB_GLOW
    );
    const a = b.side(s * side);
    a.rect(RUBBER, BACK + 0.35, 2.472, CAB - 0.15, 3.219, 0.012, 0.027);

    for (const shift of [0, 0.74])
      a.rect(
        GLASS,
        BACK + 0.392 + shift,
        2.512,
        BACK + 1.058 + shift,
        3.183,
        close ? 0.02 : 0.052,
        0.021,
        CAB_GLOW
      );
    brow.rect(
      TRIM,
      s * 0.502 - 0.232,
      3.416,
      s * 0.502 + 0.232,
      3.673,
      0.015,
      0.043
    );

    if (!close) continue;
    brow.label(
      "7295",
      TRIM,
      s * 0.502 - 0.192,
      3.439,
      s * 0.502 + 0.192,
      0.198,
      0.024
    );
    a.label(
      "cabNumber",
      YELLOW,
      6.24 + s * 0.644,
      1.954,
      6.24 - s * 0.644,
      0.509,
      0.018
    );
    b.use(YELLOW).box(
      [s * side, 3.224, BACK + 0.298],
      [s * w, 3.264, CAB - 0.09]
    );
    b.sides = 5;
    b.use(RUBBER).cylinder(
      p.at(s * 0.282, 3.235, 0.067),
      p.at(s * 0.432, 2.837, 0.067),
      0.012
    );
    b.cylinder(
      p.at(s * 1.057, 3.227, 0.051),
      p.at(s * 0.924, 2.584, 0.051),
      0.012
    );
    const rear = b.end(BACK);
    // Rearward sightlines down the walkways.
    const centre = s * 1.069;
    b.use(RUBBER).box(
      [centre - 0.18, 2.526, BACK - 0.014],
      [centre + 0.18, 3.181, BACK]
    );
    b.use(GLASS, CAB_GLOW).quad(
      [0, 2, CAB],
      rear.at(centre - 0.153, 2.558, -0.022),
      rear.at(centre + 0.153, 2.558, -0.022),
      rear.at(centre + 0.153, 3.156, -0.022),
      rear.at(centre - 0.153, 3.156, -0.022)
    );
  }

  if (!close) return;
  // Twin trumpet horns tucked under the driver's side of the brow.
  b.sides = 12;

  for (const [x, r] of [
    [-0.992, 0.114],
    [-0.784, 0.079],
  ]) {
    b.use(0x909090).tube(
      [
        [CAB + 0.03, 0.036, 3.338],
        [CAB + 0.197, 0.047, 3.338],
        [CAB + 0.306, r, 3.338],
      ],
      x
    );
    b.end(CAB + 0.306).disc(TRIM, x, 3.338, r * 0.83, 0.004);
  }
}

function nose(b: TransitBuilder, end: number, w: number) {
  const close = b.level === "Close",
    z = end - 0.173;

  b.use(YELLOW).prism(
    section([[0.792, DECK], ...shoulder(0.792, 2.806, 0.122, close ? 6 : 2)]),
    CAB,
    z
  );
  const p = b.end(z);
  p.rect(GREY, -0.476, 2.436, 0.476, 2.641, 0.015, 0.024);

  if (close) {
    p.label("KiwiRail", GREY, -0.447, 2.455, 0.447, 0.165, 0.023);

    for (const y of [2.02, 2.142]) p.disc(TRIM, -0.453, y, 0.047, 0.021, 10);
    p.disc(0x8a8a8a, -0.453, 1.818, 0.072, 0.014);
    b.sides = 6;
    b.use(STEEL).cylinder(
      [-0.824, 1.5, end + 0.034],
      [0.824, 1.5, end + 0.034],
      0.019
    );
  }

  for (const s of sides) {
    const x = s * 0.978;
    b.use(YELLOW).box(
      [x - 0.133, DECK, z - 0.216],
      [x + 0.133, 1.864, z + 0.024]
    );
    p.disc(0x646464, x, 1.742, 0.106, 0.039, close ? 14 : 8);
    p.disc(LIGHT, x, 1.742, 0.079, 0.049, close ? 14 : 8);

    b.sides = close ? 6 : 3;
    b.use(STEEL).cylinder(
      [s * 0.9, DECK, z + 0.066],
      [s * 0.9, 2.53, z + 0.066],
      0.018
    );
    b.cylinder([s * 0.9, 2.53, z + 0.066], [s * 1.22, 2.53, z + 0.066], 0.018);
    b.cylinder([s * 1.22, 2.53, z + 0.066], [s * 1.22, 2.53, CAB], 0.018);
    b.cylinder([s * 1.22, 2.53, z + 0.066], [s * 1.22, DECK, z + 0.066], 0.018);
    b.cylinder(
      [s * 1.22, 2.53, CAB + 0.09],
      [s * (w - 0.14), DECK, CAB + 0.09],
      0.018
    );

    if (!close) continue;

    const a = b.side(s * 0.792);
    a.rect(0x868686, CAB + 0.204, 1.646, z - 0.138, 2.47, 0.009, 0.036);
    a.rect(YELLOW, CAB + 0.219, 1.661, z - 0.153, 2.455, 0.016, 0.033);

    for (const y of [1.74, 2.36])
      a.rect(STEEL, CAB + 0.206, y, CAB + 0.304, y + 0.06, 0.024);
    a.rect(TRIM, z - 0.26, 1.901, z - 0.214, 2.06, 0.023);
  }
}

function radiator(b: TransitBuilder, z: number, y: number, r: number) {
  const p = b.roof(y);
  b.sides = b.level === "Close" ? 24 : 10;
  b.use(GREY).cylinder([0, y, z], [0, y + 0.051, z], r);
  p.disc(RUBBER, 0, z, r * 0.91, 0.059, b.sides);

  if (b.level !== "Close") return;

  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5;

    const blade = (radius: number, offset: number): [number, number] => [
      r * radius * Math.cos(a + offset),
      z + r * radius * Math.sin(a + offset),
    ];

    p.shape(
      0x545454,
      [blade(0.19, 0), blade(0.85, 0.17), blade(0.88, 0.46), blade(0.19, 0.34)],
      0.065
    );
  }

  p.disc(STEEL, 0, z, r * 0.179, 0.072);

  for (let j = -6; j <= 6; j++) {
    const v = r * j * 0.134;
    const x = Math.sqrt((r * 0.91) ** 2 - v * v);
    p.rect(0x898989, -x, z + v - 0.008, x, z + v + 0.008, 0.082);
  }
}

function longHood(b: TransitBuilder, end: number, h: number) {
  const close = b.level === "Close",
    top = h - 0.097;

  // Radiator shutters, engine access doors, filters and dynamic brake.
  const profile = section([
    [HOOD, DECK],
    [HOOD, top - 0.255],
    [0.701, top - 0.08],
    [0.58, top],
  ]);

  const ring = (z: number) => profile.map(([x, y]): Vec => [x, y, z]);
  b.use(YELLOW).polygon([0, 2, 0], ring(-end + 0.32));

  for (const [l, r, color] of [
    [-end + 0.32, -6.16, YELLOW],
    [-6.16, -2.27, GREY],
    [-2.27, 2.29, RED],
    [2.29, BACK, YELLOW],
  ]) {
    b.use(color).loft([ring(l), ring(r)], { caps: false });
  }

  b.use(0x555555).box(
    [-0.604, top - 0.089, -end + 0.35],
    [0.604, top + 0.01, 2.29]
  );
  radiator(b, -7.149, top, 0.608);
  radiator(b, 4.014, top, 0.528);
  b.use(TRIM).box([-0.285, top - 0.01, -2.096], [0.285, top + 0.075, -1.477]);

  if (close)
    b.roof(top + 0.075).rect(RUBBER, -0.21, -2.038, 0.21, -1.531, 0.006, 0.064);

  for (const s of sides) {
    const p = b.side(s * HOOD);

    for (const [left, right, bottom, high] of [
      [-8.093, -6.296, 1.75, 2.641],
      [-8.093, -6.296, 3.126, 3.46],
      [2.495, 3.218, 1.768, 3.259],
      [3.636, 4.83, 2.145, 2.905],
      [3.392, 5.014, 3.031, 3.454],
    ]) {
      p.rect(TRIM, left, bottom, right, high, close ? 0.014 : 0.047);

      if (!close) continue;

      if (high > 3.4) {
        for (let y = bottom + 0.042; y < high - 0.018; y += 0.059)
          p.rect(0x747474, left + 0.011, y, right - 0.011, y + 0.017, 0.021);
      } else
        for (let z = left + 0.044; z < right - 0.016; z += 0.085)
          p.rect(0x717171, z, bottom + 0.011, z + 0.027, high - 0.011, 0.021);
    }

    // The hood lettering is still legible at the medium cut.
    const centre = -1.91;
    p.label(
      "KiwiRail",
      s > 0 ? RED : GREY,
      centre + s * 3.89,
      1.795,
      centre - s * 3.89,
      1.53,
      0.008,
      { at: -2.27, color: s > 0 ? GREY : RED }
    );

    b.sides = close ? 5 : 3;

    for (const [l, r] of [
      [-end + 0.176, -6.22],
      [3.41, BACK],
    ]) {
      const x = s * 1.237;
      b.use(STEEL).cylinder([x, 2.479, l], [x, 2.479, r], 0.018);

      for (const z of [l, r]) b.cylinder([x, DECK, z], [x, 2.479, z], 0.018);
    }

    if (!close) continue;

    for (let j = 0; j <= 12; j++) {
      const z = -6.13 + j * 0.698;
      p.rect(TRIM, z - 0.01, 1.742, z + 0.01, 3.397, 0.013);

      if (j === 12) continue;
      p.rect(TRIM, z + 0.081, 3.126, z + 0.126, 3.246, 0.014);

      for (const y of [1.832, 3.213])
        p.rect(0x959595, z + 0.597, y, z + 0.682, y + 0.078, 0.018);
    }

    p.rect(TRIM, -6.13, 3.4, 2.262, 3.423, 0.015);
    p.rect(TRIM, -6.13, 1.705, 2.262, 1.734, 0.012);
  }
}

function chassis(b: TransitBuilder, end: number, w: number) {
  const close = b.level === "Close";
  b.use(0x464646).box(
    [-w + 0.116, 1.158, -end + 0.13],
    [w - 0.116, 1.5, end - 0.13]
  );
  b.use(YELLOW).box([-w, 1.395, -end], [w, DECK, end]);
  b.use(0x424242).prism(
    section([
      [0.8, 0.267],
      [1.042, 0.42],
      [1.042, 1.145],
    ]),
    -0.498,
    2.157
  );
  b.use(0x525252).box([-1.051, 0.33, -2.258], [1.051, 1.146, -0.649]);

  for (const s of sides) {
    const z = s * end;
    b.use(YELLOW).prism(
      section([
        [1.008, 0.198],
        [1.164, 0.389],
        [1.164, 1.398],
      ]),
      z - s * 0.226,
      z
    );
    coupler(b, z);

    b.use(0x686868).box(
      [-1.038, 0.123, z - s * 0.213],
      [1.038, 0.201, z + s * 0.089]
    );

    for (const u of [-end + 0.545, 4.584, end - 0.545]) {
      for (const y of [0.556, 0.827, 1.098, 1.369]) {
        if (close)
          b.use(0x747474).box(
            [s * 1.12, y, u - 0.194],
            [s * 1.322, y + 0.044, u + 0.194]
          );
        else
          b.side(s * 1.322).rect(0x747474, u - 0.194, y, u + 0.194, y + 0.044);
      }

      for (const k of sides) {
        const l = u + k * 0.207;

        b.use(YELLOW).box(
          [s * 1.217, 0.555, l - 0.023],
          [s * 1.328, 1.406, l + 0.023]
        );
      }
    }

    if (!close) continue;
    const p = b.end(z);
    p.label("DFT7295", YELLOW, -0.348 * s, 1.103, 0.348 * s, 0.186, 0.012);
    b.sides = 6;

    for (const k of sides) {
      for (let i = 0; i < 3; i++) {
        const x = k * (0.511 + i * 0.163);
        p.disc(TRIM, x, 1.119, 0.058, 0.018, 8);

        const hose = [
          [1.12, 0.02, 0],
          [1.08, 0.083, 0.029],
          [0.993, 0.123, 0.061],
          [0.878, 0.142, 0.075],
          [0.691, 0.139, 0.058],
          [0.397, 0.086, 0],
        ];

        b.use(RUBBER).loft(
          hose.map(([y, d, offset]) =>
            Array.from({ length: 6 }, (_, n) => {
              const angle = (n * Math.PI) / 3;

              return p.at(
                x - k * offset + Math.cos(angle) * 0.027,
                y,
                d + Math.sin(angle) * 0.027
              );
            })
          ),
          { caps: false }
        );
        b.use(STEEL).cylinder(
          p.at(x, 0.397, 0.086),
          p.at(x, 0.331, 0.086),
          0.034
        );
      }

      b.use(TRIM).triangle(
        [0, 0.66, z - s * 0.06],
        p.at(0, 0.537, 0.01),
        p.at(k * 0.689, 0.201, 0.01),
        p.at(0, 0.201, 0.184)
      );
    }

    const a = b.side(s * 1.051);

    for (const u of [-2.206, -1.448]) {
      a.rect(TRIM, u, 0.403, u + 0.704, 1.054, 0.007);
      a.rect(0x585858, u + 0.024, 0.421, u + 0.68, 1.031, 0.013);

      for (let j = 0; j < 6; j++)
        a.rect(
          TRIM,
          u + 0.099,
          0.534 + j * 0.068,
          u + 0.614,
          0.568 + j * 0.068,
          0.019
        );
    }

    b.sides = 12;
    b.use(0x767676).cylinder(
      [s * 1.101, 1.224, -3.619],
      [s * 1.101, 1.224, -0.488],
      0.145
    );

    for (const u of [-3.401, -0.694])
      b.use(TRIM).cylinder(
        [s * 1.101, 1.224, u],
        [s * 1.101, 1.224, u + 0.064],
        0.158
      );
  }
}

function tail(b: TransitBuilder, end: number) {
  const z = -end + 0.32;
  const p = b.end(z);
  p.rect(TRIM, -0.156, 3.19, 0.156, 3.696, 0.036, 0.067);

  for (const y of [3.325, 3.548]) p.disc(STEEL, 0, y, 0.089, 0.048);

  if (b.level === "Close") {
    p.label("DFT7295", YELLOW, 0.311, 2.86, -0.311, 0.214, 0.014);
    p.label("KiwiRail", GREY, 0.485, 2.51, -0.485, 0.192, 0.013);
  }

  for (const s of sides) {
    b.sides = b.level === "Close" ? 5 : 3;
    b.use(STEEL).cylinder(
      [s * 1.24, 2.479, z - 0.144],
      [s * 0.267, 2.479, z - 0.144],
      0.018
    );
    b.cylinder(
      [s * 0.267, 2.479, z - 0.144],
      [s * 0.267, DECK, z - 0.144],
      0.018
    );
    p.disc(TRIM, s * 0.605, 1.892, 0.097, 0.016);
    p.disc(STEEL, s * 0.605, 1.892, 0.069, 0.027);
  }
}

/** Keep the cab wider than the engine compartment even at the last cut.
 * Only the cab lights up. The long hood has no passenger glazing. */
function distantDiesel(car: CarSize, level: "Low" | "Far") {
  const b = new TransitBuilder(level);

  const end = car.length / 2,
    w = car.width / 2,
    h = car.height;

  const low = level === "Low";

  // No hidden bottoms between the hoods and the deck.
  const band = (
    color: number,
    l: number,
    r: number,
    width: number,
    bottom: number,
    top: number,
    roof = color
  ) => {
    const rect = (z: number): Vec[] => [
      [-width, bottom, z],
      [-width, top, z],
      [width, top, z],
      [width, bottom, z],
    ];

    const centre: Vec = [0, (top + bottom) / 2, (l + r) / 2];

    const a = rect(l),
      c = rect(r);

    // The cab closes both adjoining ends of the hoods.
    b.use(color);

    if (l !== CAB) b.polygon(centre, a);

    if (r !== BACK) b.polygon(centre, c);
    b.quad(centre, a[0], a[1], c[1], c[0]);
    b.quad(centre, a[2], a[3], c[3], c[2]);
    b.use(roof).quad(centre, a[1], a[2], c[2], c[1]);
  };

  band(TRIM, -end, end, w, low ? 1.116 : 0.25, DECK, YELLOW);
  band(0x676767, -end + 0.32, BACK, HOOD, DECK, h - 0.09, GREY);
  band(YELLOW, CAB, end - 0.173, 0.792, DECK, 2.806);

  if (low) {
    b.use(YELLOW).prism(
      section([
        [w, DECK],
        [w, 3.259],
        [0.84, h],
      ]),
      BACK,
      CAB
    );
  } else band(YELLOW, BACK, CAB, w, DECK, h);

  for (const s of sides) {
    b.side(s * w).rect(
      GLASS,
      BACK + 0.392,
      2.512,
      CAB - 0.192,
      3.183,
      0.016,
      0,
      CAB_GLOW
    );
    const x = s * 0.943;
    b.end(CAB).rect(GLASS, x - 0.26, 2.53, x + 0.26, 3.201, 0.053, 0, CAB_GLOW);
  }

  b.end(CAB).rect(GLASS, -0.579, 2.816, 0.579, 3.196, 0.055, 0, CAB_GLOW);

  if (low) {
    band(TRIM, -2.24, 2.15, 1.061, 0.293, 1.116);

    for (const s of sides) {
      const z = s * end;
      band(YELLOW, z - s * 0.226, z, 1.164, 0.148, 1.398);
      coupler(b, z);
      const p = b.side(s * HOOD);
      p.rect(YELLOW, 2.29, DECK, BACK, h - 0.095, 0.036);
      p.rect(TRIM, 2.495, 1.768, 3.218, 3.259, 0.083);
      p.rect(TRIM, 3.561, 2.145, 4.904, 3.39, 0.083);
      p.rect(YELLOW, -end + 0.32, DECK, -6.16, h - 0.095, 0.036);
      p.rect(TRIM, -8.122, 1.754, -6.316, 2.759, 0.083);
      b.side(s * w).rect(YELLOW, -end, 1.36, end, DECK, 0.021);
    }

    b.end(-end + 0.32).rect(YELLOW, -HOOD, DECK, HOOD, h - 0.09, 0.031);
    runningGear(b, car.length, true);
  }

  return b.build();
}

export function createLocomotiveGeometry(
  car: CarSize,
  level: TransitLevel = "Close"
) {
  if (level === "Low" || level === "Far") return distantDiesel(car, level);
  const b = new TransitBuilder(level);

  const w = car.width / 2,
    end = car.length / 2;

  chassis(b, end, w);
  cab(b, w, car.height);
  nose(b, end, w);
  longHood(b, end, car.height);
  tail(b, end);
  runningGear(b, car.length, true);

  return b.build();
}
