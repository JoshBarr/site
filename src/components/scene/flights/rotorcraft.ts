import type { Vec } from "../models/builder";
import type { AirframeBuilder, Section } from "./aircraftModels";
import { fleet } from "./fleet";

const carbon = 0x252525,
  metal = 0x888888,
  silver = 0xdadada;

// Nose to tail in thousandths of fuselage length. Side elevations set the
// roof and keel, the plan views set the beam. The EC130 tapers just aft
// of the pilot seats. The H145 keeps its width back to the loading doors.
const ec130: Section[] = [
  [0, 6, -42, 6],
  [7, 35, -41, 19],
  [24, 55, -35, 35],
  [55, 74, -26, 51],
  [94, 88, -14, 68],
  [133, 95, -6, 78],
  [190, 95, -4, 82],
  [248, 90, -5, 83],
  [335, 73, -6, 80],
  [391, 57, 1, 69],
  [452, 38, 13, 46],
  [478, 27, 21, 31],
];

const h145: Section[] = [
  [0, 6, -10, 9],
  [7, 31, -10, 20],
  [21, 49, -8, 32],
  [53, 66, -4, 49],
  [96, 73, -1, 68],
  [151, 77, 0, 79],
  [217, 79, 0, 82],
  [348, 78, -1, 83],
  [395, 74, 0, 82],
  [442, 61, 10, 67],
  [493, 39, 29, 46],
  [529, 24, 52, 23],
];

function cabin(b: AirframeBuilder, rescue: boolean) {
  const sections = rescue ? h145 : ec130;
  const count = b.close ? 32 : b.medium ? 20 : b.far ? 8 : 12;

  // Rounded rectangles through the cabin, blending into the domed canopy.
  const rings = sections.flatMap(([z, w, y, h = w], i) => {
    if (!b.medium && [1, 3, 6, 9].includes(i)) return [];

    if (b.far && [4, 8].includes(i)) return [];

    const power =
      1 - Math.min(1, z / 160, (530 - z) / 120) * (rescue ? 0.36 : 0.27);

    const curve = (v: number) => Math.sign(v) * Math.abs(v) ** power;

    const ring = Array.from({ length: count }, (_, j): Vec => {
      const a = (j * 2 * Math.PI) / count;

      return [w * curve(Math.cos(a)), y + h * curve(Math.sin(a)), z];
    });

    return [ring];
  });

  b.painted(() => b.smooth(() => b.loft(rings)));
  b.sides = b.close ? 20 : b.medium ? 12 : b.far ? 5 : 8;
  b.painted(() => {
    b.shell(
      rescue
        ? [
            [463, 32, 48, 29],
            [530, 23, 57, 22],
            [796, 14, 46, 14],
            [849, 14, 49, 16],
          ]
        : [
            [409, 45, 10, 49],
            [496, 31, 22, 35],
            [684, 20, 25, 23],
            [829, 15, 27, 16],
            [854, 13, 31, 16],
          ]
    );
    b.shell(
      rescue
        ? [
            [145, 17, 72, 7],
            [206, 53, 81, 25],
            [294, 69, 85, 39],
            [385, 69, 85, 37],
            [464, 55, 77, 27],
            [516, 23, 70, 11],
          ]
        : [
            [151, 13, 66, 7],
            [220, 56, 74, 27],
            [270, 59, 76, 32],
            [410, 49, 74, 34],
            [449, 39, 65, 22],
            [487, 18, 50, 13],
          ]
    );
  });

  if (!b.medium) return;

  // Windscreen spine follows the cabin sections rather than cutting a
  // straight chord through the bubble.
  if (b.close) {
    b.sides = 8;
    const centre = count / 4;

    for (let i = 1; i <= 5; i++) {
      b.use(carbon).cylinder(rings[i - 1][centre], rings[i][centre], 2.4);
    }

    for (const side of [-1, 1]) {
      const blade = centre + side * 2;
      b.use(metal).cylinder(rings[2][blade], rings[3][blade], 1.25);
      b.cylinder(rings[3][blade], rings[4][blade], 1.25);
      b.use(carbon).cylinder(rings[4][blade], rings[5][centre + side], 1.6);
    }
  }

  // One exhaust above the EC130 boom, a pair on the H145 shoulders.
  for (const x of rescue ? [-46, 46] : [0]) {
    b.sides = b.close ? 20 : 12;

    const end = rescue ? 505 : 531,
      h = rescue ? 93 : 77,
      r = rescue ? 14 : 20;

    b.use(0x505050).shell(
      [
        [end - 105, r * 0.9, h - 16],
        [end - 38, r, h - 4],
        [end, r, h],
      ],
      x
    );
    b.use(metal).shell(
      [
        [end - 3, r + 0.3, h],
        [end, r + 0.4, h],
      ],
      x
    );
    b.use(0x151515).shell(
      [
        [end, r * 0.83, h],
        [end + 1, r * 0.82, h],
      ],
      x
    );
  }
}

function fenestron(b: AirframeBuilder, rescue: boolean) {
  const rotor = fleet[b.id].rotors[1];
  const [, hy, hz] = rotor.hubs[0];

  const z = 500 + 1000 * hz,
    y = 1000 * hy,
    inner = rotor.radius * 1000 + 2;

  const n = b.close ? 48 : b.medium ? 24 : b.far ? 10 : 16;

  // Sample the entire fin contour around the duct. Each radial section
  // connects a circular throat to the actual outline, including the keel.
  const outline: [number, number][] = rescue
    ? [
        [1000, 53],
        [993, 75],
        [955, 126],
        [988, 201],
        [910, 215],
        [812, 73],
        [791, 57],
        [791, 34],
        [827, 13],
        [865, -37],
        [948, -24],
        [957, 5],
        [988, 30],
      ]
    : [
        [1000, 42],
        [994, 63],
        [958, 111],
        [991, 204],
        [899, 194],
        [817, 53],
        [799, 41],
        [799, 13],
        [839, -8],
        [900, -62],
        [950, -48],
        [957, -20],
        [990, 19],
      ];

  const rings: Vec[][] = [];

  for (const [i, [station, height]] of outline.entries()) {
    const [next, h] = outline[(i + 1) % outline.length];
    const start = Math.atan2(height - y, station - z);
    const end = Math.atan2(h - y, next - z);
    const turn = end - start + (end < start ? 2 * Math.PI : 0);
    const steps = Math.ceil((turn * n) / (2 * Math.PI));

    for (let j = 0; j < steps; j++) {
      // Intersect evenly spaced spokes with this edge, so long edges
      // cannot cut across the blade tips at lower detail.
      const angle = start + (j * turn) / steps;

      const u = Math.cos(angle),
        v = Math.sin(angle);

      const distance =
        ((station - z) * (h - height) - (height - y) * (next - station)) /
        (u * (h - height) - v * (next - station));

      const outerY = y + v * distance;
      const pt = (x: number, r: number): Vec => [x, y + v * r, z + u * r];
      const edge = 9 - 4 * Math.max(0, Math.min(1, (outerY - 95) / 65));
      rings.push(
        b.medium
          ? [
              pt(-12, inner),
              pt(-16, inner + 4),
              pt(-16, inner + 10),
              pt(-edge, distance),
              pt(edge, distance),
              pt(16, inner + 10),
              pt(16, inner + 4),
              pt(12, inner),
            ]
          : [
              pt(-13, inner),
              pt(-edge, distance),
              pt(edge, distance),
              pt(13, inner),
            ]
      );
    }
  }

  rings.push(rings[0]);
  b.painted(() => b.smooth(() => b.loft(rings, { caps: false, ring: false })));
  // Keep the bore dark, with a sharp lip between it and the paint.
  b.use(carbon);

  for (let i = 1; i < rings.length; i++) {
    const prev = rings[i - 1],
      curr = rings[i];

    b.quad(
      prev[2],
      prev[0],
      curr[0],
      curr[curr.length - 1],
      prev[prev.length - 1]
    );
  }

  if (!b.far) {
    b.sides = b.close ? 12 : 7;
    b.use(carbon).cylinder([-22, y, z], [22, y, z], 10);
    b.use(metal).cylinder([-23, y, z], [23, y, z], 6);

    if (b.medium) {
      // Fixed vanes and rim sit on the far face of the rotating fan.
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        b.use(metal).cylinder(
          [11, y, z],
          [11, y + Math.sin(a) * inner, z + Math.cos(a) * inner],
          1.35
        );
      }

      b.use(silver).cylinder(
        rescue ? [0, 205, 931] : [0, 195, 921],
        rescue ? [0, 216, 931] : [0, 202, 921],
        4
      );
    }
  }

  // A narrow, nearly unswept stabilizer, ahead of the shroud.
  const span = rescue ? 109 : 128,
    h = rescue ? 47 : 24,
    station = rescue ? 769 : 697;

  for (const side of [-1, 1]) {
    const x = side * span;
    b.use(rescue ? carbon : silver).slab(
      [
        [0, h, station - 18],
        [x, h, station - 16],
        [x, h, station + 17],
        [0, h, station + 20],
      ],
      [0, -5, 0]
    );
  }
}

function skids(b: AirframeBuilder, rescue: boolean) {
  const r = rescue ? 4 : 5;
  const floor = -fleet[b.id].ride * 1000 + r;
  b.sides = b.close ? 10 : b.medium ? 7 : 4;

  for (const side of [-1, 1]) {
    const x = side * (rescue ? 98 : 106);

    const start = rescue ? 171 : 163,
      end = rescue ? 386 : 407;

    b.use(rescue ? carbon : silver).cylinder(
      [x, floor, start],
      [x, floor, end],
      r
    );
    b.cylinder([x, floor + 17, start - 34], [x, floor, start], r);

    for (const station of rescue ? [182, 343] : [178, 379]) {
      const root: Vec = [side * 50, -57, station];
      const knee: Vec = [x * 0.92, floor + 31, station];
      const foot: Vec = [x, floor, station + 3];

      if (!rescue && station === 379) {
        // The aft cross-tube sits inside a broad swept fairing on the EC130.
        b.slab(
          [
            [side * 38, -55, 331],
            [side * 38, -55, 392],
            [x, floor, 407],
            [x, floor, 381],
          ],
          [side * 6, 0, 0]
        );
      } else if (!b.medium) b.cylinder(root, foot, r);
      else {
        b.cylinder(root, knee, r);
        b.cylinder(knee, foot, r);
        b.cylinder([x, floor, station - 8], [x, floor, station + 12], r + 1);
      }
    }

    if (b.medium) {
      b.cylinder(
        [x * 0.95, floor + 32, start + 6],
        [x * 0.95, floor + 32, end - 18],
        2.7
      );

      if (!rescue) {
        b.cylinder(
          [x * 0.95, floor + 32, start + 6],
          [x * 0.95, floor + 44, start - 7],
          2.7
        );
        b.cylinder([x, floor, end - 5], [x, floor + 7, end + 12], r);
      }

      if (rescue)
        b.use(carbon).box([x - 6, floor + 30, 180], [x + 6, floor + 35, 365]);
    }
  }
}

function fittings(b: AirframeBuilder, rescue: boolean) {
  const [, hy, hz] = fleet[b.id].rotors[0].hubs[0];

  const top = hy * 1000,
    shaft = 500 + hz * 1000;

  b.sides = b.close ? 12 : b.medium ? 8 : 5;
  b.use(metal).cylinder([0, 81, shaft], [0, top, shaft], 8);
  b.use(carbon).cylinder([0, top - 5, shaft], [0, top + 5, shaft], 20);

  if (b.close) {
    b.use(metal).cylinder([0, top + 5, shaft], [0, top + 8, shaft], 13);
    b.use(0x525252).cylinder([0, top + 8, shaft], [0, top + 10, shaft], 9);

    for (const side of [-1, 1]) {
      b.use(metal).cylinder(
        [side * 8, top - 20, shaft - 9],
        [side * 10, top - 4, shaft - 13],
        1.6
      );
      b.use(carbon).cylinder(
        [side * 8, top - 20, shaft + 9],
        [side * 10, top - 4, shaft + 13],
        1.6
      );
    }
  }

  if (b.far) return;
  skids(b, rescue);

  if (!b.medium) return;
  b.use(metal).cylinder([0, top - 23, shaft], [0, top - 17, shaft], 15);

  for (const side of [-1, 1]) {
    b.use(carbon).cylinder(
      [side * 14, top - 21, shaft],
      [side * 19, top, shaft],
      1.7
    );

    if (b.close) {
      const x = side * (rescue ? 79 : 95);
      b.use(silver).box(
        [x - 2, 0, rescue ? 225 : 191],
        [x + 2, 3, rescue ? 241 : 207]
      );

      if (rescue) {
        b.use(carbon).cylinder([x, -22, 260], [x, -22, 383], 1.6);

        for (const z of [260, 383])
          b.cylinder([side * 70, -22, z], [x, -22, z], 2.3);
      }
    }
  }

  if (!rescue) return;

  if (b.close) {
    b.use(silver).slab(
      [
        [-2, 117, 357],
        [-2, 137, 387],
        [-2, 117, 380],
      ],
      [4, 0, 0]
    );
    b.use(carbon).cylinder([0, 74, 144], [0, 98, 145], 1.2);
  }

  // Life Flight's starboard hoist, bracket and belly searchlight.
  b.use(carbon).cylinder([55, 75, 275], [103, 83, 275], 5);
  b.cylinder([58, 58, 303], [99, 81, 291], 4);
  b.shell(
    [
      [244, 5, 89],
      [251, 15, 89],
      [296, 15, 89],
      [307, 6, 89],
    ],
    101
  );
  b.use(metal).cylinder([102, 82, 268], [102, 61, 268], 5);
  b.use(carbon).cylinder([0, -66, 189], [0, -95, 189], 7);
  b.shell([
    [161, 10, -96],
    [185, 14, -96],
    [201, 6, -96],
  ]);
  b.use(silver).shell([
    [159, 8, -96],
    [162, 9, -96],
  ]);
}

export function rotorcraft(b: AirframeBuilder) {
  const rescue = b.id === "rescue";
  cabin(b, rescue);
  fenestron(b, rescue);
  fittings(b, rescue);
}
