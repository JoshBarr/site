import { rotorcraft } from "./rotorcraft";
import { BufferAttribute, Vector3 } from "three/webgpu";
import { ModelBuilder, type Vec } from "../models/builder";
import {
  paintPanel,
  registrationPanel,
  paintAtlas,
  fleet,
  type DesignId,
  type AircraftLevel,
} from "./fleet";

// Sections in thousandths of the length, nose at zero, tail at 1000.
// Each is [station, half-width, centre height, optional half-height].
export type Section = [number, number, number, number?];

const WHITE = 0xeeeeee,
  WING = 0xcacaca,
  EDGE = 0xaaaaaa,
  ALLOY = 0x777777,
  DARK = 0x242424;

type PaintSurface = "body" | "nacelle" | "fin" | "winglet";

export class AirframeBuilder extends ModelBuilder {
  private paintRanges: [number, number, PaintSurface][] = [];
  private rounded: [number, number][] = [];
  readonly close: boolean;
  readonly medium: boolean;
  readonly far: boolean;
  constructor(
    readonly id: DesignId,
    level: AircraftLevel,
    readonly registration: number
  ) {
    super();
    this.close = level === "Close";
    this.medium = this.close || level === "Medium";
    this.far = level === "Far";
    this.sides = this.close ? 32 : this.medium ? 16 : this.far ? 6 : 10;
  }

  painted(draw: () => void, surface: PaintSurface = "body") {
    const start = this.size;
    this.use(0xffffff);
    draw();
    this.paintRanges.push([start, this.size, surface]);
  }

  shell(sections: Section[], x = 0) {
    this.smooth(() =>
      this.tube(
        sections.map(([z, r, y, h]) => [z, r, y, h ?? r]),
        x
      )
    );
  }

  smooth(draw: () => void) {
    const start = this.size;
    draw();
    this.rounded.push([start, this.size]);
  }

  body(sections: Section[]) {
    this.painted(() => this.shell(sections));
    this.sides = this.close ? 18 : this.medium ? 10 : this.far ? 4 : 6;
  }

  override build() {
    const geometry = super.build();
    const { position, normal } = geometry.attributes;
    // Smooth the curved shells without softening window frames, control
    // surfaces or caps. The rest of the fleet uses flat-shaded triangles.
    const summed = new Map<string, Vector3>();
    const v = new Vector3();

    for (const [first, last] of this.rounded) {
      summed.clear();
      const keys: string[] = [];

      for (let i = first; i < last; i++) {
        if (Math.abs(normal.getZ(i)) > 0.9999) continue;

        const key =
          position.getX(i) + "," + position.getY(i) + "," + position.getZ(i);

        keys[i - first] = key;
        let sum = summed.get(key);

        if (!sum) {
          sum = new Vector3();
          summed.set(key, sum);
        }

        sum.add(v.fromBufferAttribute(normal, i));
      }

      keys.forEach((key, index) => {
        const n = summed.get(key)!.normalize();
        normal.setXYZ(first + index, n.x, n.y, n.z);
      });
    }

    // A separate atlas panel for each side keeps lettering readable.
    const uvs = new Float32Array(position.count * 2);

    const reg = registrationPanel(this.id, this.registration);

    const port = paintPanel(this.id, false),
      starboard = paintPanel(this.id, true);

    for (const [first, last, surface] of this.paintRanges) {
      for (let i = first; i < last; i += 3) {
        const right =
          position.getX(i) + position.getX(i + 1) + position.getX(i + 2) > 0;

        const panel = right ? starboard : port;

        // The registered section is bounded by two complete fuselage rings.
        // Keep its UV seams off the adjacent fin, wing and engine shells.
        const numbered =
          reg &&
          surface === "body" &&
          [i, i + 1, i + 2].every(
            (k) => position.getZ(k) >= reg.start && position.getZ(k) <= reg.end
          );

        for (let k = i; k < i + 3; k++) {
          let z = position.getZ(k),
            y = position.getY(k);

          if (surface === "winglet") {
            z = 2 * (z - 300);
            y = 2 * y + 75;
          } else if (surface === "nacelle") {
            // Isolated paint above the nose for nacelle logos.
            if (this.id === "kingAir") {
              z = (z - 110) * 0.84;
              y += 175;
            } else {
              z = 178 + 3 * (z - 327);
              y = 147 + 2.8 * (y + 42);
            }
          } else if (numbered) {
            z += reg.dx;
            y += reg.dy;
          } else {
            z = Math.max(2, Math.min(998, z));
            y = Math.max(-87, Math.min(243, y));
          }

          uvs[2 * k] = (panel.x + panel.scale * z) / paintAtlas.width;
          uvs[2 * k + 1] =
            1 - (panel.y + panel.scale * (246 - y)) / paintAtlas.height;
        }
      }
    }

    geometry.deleteAttribute("glow");
    geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
    geometry.translate(0, 0, -500);
    geometry.scale(0.001, 0.001, 0.001);

    return geometry;
  }
}

type Chord = [number, number, number, number, number]; // span, height, front, back, thickness

function flyingSurface(
  b: AirframeBuilder,
  sections: Chord[],
  tone = WING,
  leadingEdge = EDGE
) {
  for (const side of [-1, 1]) {
    const rings = sections.map(([x, y, front, back, t]) => {
      const at = (u: number, h: number): Vec => [
        side * x,
        y + h * t,
        front + (back - front) * u,
      ];

      return b.medium
        ? [
            at(0, 0),
            at(0.035, 0.28),
            at(0.24, 0.65),
            at(0.65, 0.42),
            at(1, 0),
            at(0.64, -0.22),
            at(0.2, -0.35),
          ]
        : [at(0, 0), at(0.25, 0.55), at(1, 0), at(0.25, -0.35)];
    });

    b.use(tone).loft(rings);

    if (!b.close) continue;

    for (let i = 1; i < rings.length; i++) {
      const p = rings[i - 1],
        q = rings[i];

      const strip = (a: Vec, c: Vec, f: number): Vec => [
        a[0],
        a[1] + (c[1] - a[1]) * f + 0.22,
        a[2] + (c[2] - a[2]) * f,
      ];

      // Keep the reference below this panel, even on wings with dihedral.
      const inside: Vec = [q[0][0], q[0][1] - 30, q[0][2]];

      for (const [start, amount, width] of [
        [1, 0.04, 0.16],
        [3, 0.21, 0.016],
      ]) {
        const edge = (s: Vec[], f: number) => strip(s[start], s[start + 1], f);
        b.use(start === 1 ? leadingEdge : ALLOY).quad(
          inside,
          edge(p, amount),
          edge(q, amount),
          edge(q, amount + width),
          edge(p, amount + width)
        );
      }
    }
  }
}

function fin(
  b: AirframeBuilder,
  points: [number, number][],
  width: number,
  x = 0
) {
  b.painted(
    () =>
      b.slab(
        points.map(([z, y]): Vec => [x - width / 2, y, z]),
        [width, 0, 0]
      ),
    "fin"
  );
}

function wheels(
  b: AirframeBuilder,
  x: number,
  z: number,
  top: number,
  r: number,
  spread: number,
  single = false
) {
  const y = -fleet[b.id].ride * 1000 + r;
  const at: Vec = [x, y, z];
  const from: Vec = [spread, top, z - 4];
  b.sides = b.close ? 14 : b.medium ? 8 : 5;
  b.use(EDGE).cylinder(from, at, r * 0.2);

  if (b.close)
    b.use(ALLOY).cylinder([spread, top, z + 16], [x, y + 6, z], r * 0.11);

  for (const side of single ? [1] : [-1, 1]) {
    const axle = (d: number): Vec => [
      x + side * r * (d - (single ? 0.43 : 0)),
      y,
      z,
    ];

    b.use(DARK).cylinder(axle(0.13), axle(0.73), r);

    if (b.medium) b.use(EDGE).cylinder(axle(0.09), axle(0.77), r * 0.5);

    if (b.close) b.use(ALLOY).cylinder(axle(0.08), axle(0.79), r * 0.24);
  }
}

function airliner(b: AirframeBuilder, gear: boolean) {
  // Locate both engines and the shared wing from the Airbus plan views.
  // A321 has a plug ahead of the wing as well as one behind it.
  const boeing = b.id === "b738";
  const jetstar = b.id === "j320" || b.id === "j321";

  const long = b.id === "a321" || b.id === "j321",
    k = 37.57 / fleet[b.id].length;

  const intake = boeing
    ? 313
    : ((long ? 15.4 : 11.14) * 1000) / fleet[b.id].length;

  const root = boeing ? 324 : intake + 14 * k;

  const nose: Section[] = [
    [0, 4, -18],
    [3, 13, -17, 9],
    [11, 24, -16, 16],
    [28, 35, -12, 24],
    [43, 41, -8, 32],
    [56, 46, -4, 41],
    [75, 50, -1, 49],
    [109, 52.5, 0],
  ];

  const tail: Section[] = [
    [727, 53, 0],
    [778, 51, 2],
    [817, 47, 6],
    [875, 37, 14],
    [946, 20, 22],
    [992, 7, 24],
    [1000, 2, 24],
  ];

  const sections: Section[] = [...nose, ...tail].map(([z, r, y, h]) => [
    z < 500 ? z * k * (boeing ? 1.21 : 1) : 1000 - (1000 - z) * k,
    r * k * (boeing ? 0.94 : 1),
    y * k,
    (h ?? r) * k * (boeing ? 0.97 : 1),
  ]);

  b.body(
    b.medium
      ? sections
      : sections.filter((_, i) => [0, 2, 4, 6, 7, 8, 11, 13, 14].includes(i))
  );

  const wing = (
    x: number,
    y: number,
    a: number,
    c: number,
    t: number
  ): Chord => [x * k, y * k, root + a * k, root + c * k, t * k];

  if (b.medium)
    b.use(WHITE).shell([
      [root - 38, 30 * k, -25 * k, 11 * k],
      [root + 50 * k, 62 * k, -29 * k, 26 * k],
      [root + 176 * k, 60 * k, -31 * k, 26 * k],
      [root + 275 * k, 26 * k, -29 * k, 16 * k],
    ]);
  const tip = boeing ? wing(464, 22, 256, 296, 5) : wing(464, 14, 239, 285, 5);
  flyingSurface(b, [
    wing(0, -33, 0, 192, 26),
    boeing ? wing(175, -13, 83, 190, 16) : wing(164, -17, 86, 192, 17),
    tip,
  ]);
  flyingSurface(b, [
    [
      0,
      (boeing ? 29 : 20) * k,
      1000 - (boeing ? 156 : 201) * k,
      1000 - 54 * k,
      12 * k,
    ],
    [
      (boeing ? 191 : 165) * k,
      (boeing ? 58 : 44) * k,
      1000 - 81 * k,
      1000 - 24 * k,
      4 * k,
    ],
  ]);
  fin(
    b,
    [
      [1000 - (boeing ? 329 : 254) * k, 39 * k],
      [1000 - (boeing ? 175 : 191) * k, 70 * k],
      [1000 - (boeing ? 44 : jetstar ? 85 : 67) * k, (boeing ? 241 : 212) * k],
      [1000 - (boeing ? 5 : jetstar ? 36 : 18) * k, (boeing ? 241 : 212) * k],
      [1000 - 53 * k, 31 * k],
    ],
    11 * k
  );

  for (const sign of [-1, 1]) {
    const x = sign * tip[0];

    const winglet: Vec[] = [
      [x, tip[1], tip[2]],
      [x + sign * 11 * k, (boeing ? 89 : 73) * k, tip[3] + 5 * k],
      [x + sign * 11 * k, (boeing ? 89 : 73) * k, tip[3] + 19 * k],
      [x, tip[1], tip[3]],
    ];

    const thickness: Vec = [sign * 2, 0, 0];

    if (!jetstar && !boeing)
      b.painted(() => b.slab(winglet, thickness), "winglet");
    else b.use(jetstar ? 0x888888 : 0x595959).slab(winglet, thickness);

    if (b.medium && (jetstar || boeing)) {
      // Bare leading edge ahead of the painted winglet.
      const rise = (boeing ? 89 : 73) * k;
      const end = x + sign * 11 * k;
      b.use(WHITE).slab(
        [
          [x, tip[1], tip[2] - 0.5],
          [end, rise, tip[3] + 4.5 * k],
          [end, rise, tip[3] + 7 * k],
          [x, tip[1], tip[2] + 5],
        ],
        [sign * 2.3, 0, 0]
      );
    }

    const engineX = sign * (boeing ? 128 : 153) * k,
      cy = (boeing ? -44 : -52) * k,
      radius = (boeing ? 28 : 36) * k;

    const front = intake + 2 * k;

    // The pylon wraps over the nacelle and tapers into the wing.
    const mount = (z: number, y: number): Vec => [
      engineX - 6 * k,
      y * k,
      front + z * k,
    ];

    b.use(WING).slab(
      [
        mount(27, -29),
        mount(32, -15),
        mount(114, -11),
        mount(165, -19),
        mount(92, -41),
      ],
      [12 * k, 0, 0]
    );

    const ring = (z: number, r: number): Section => [
      front + z * k,
      r * radius,
      cy,
      r * radius * (boeing ? 0.91 : 1),
    ];

    const nacelle = () =>
      b.shell(
        b.medium
          ? [ring(13, 0.998), ring(32, 1), ring(68, 0.96), ring(91, 0.86)]
          : [ring(0, 1), ring(93, 0.83)],
        engineX
      );

    if (boeing && b.medium) b.painted(nacelle, "nacelle");
    else {
      b.use(jetstar ? 0xcacaca : WHITE);
      nacelle();
    }

    if (b.far) continue;

    // Open, rolled inlet lip with the fan set back inside the duct.
    if (b.medium) {
      const lip = (i: number): Vec[] => {
        const a = ((i + 0.5) * Math.PI * 2) / b.sides;

        const at = (z: number, r: number): Vec => [
          engineX + radius * r * Math.cos(a),
          cy + radius * r * Math.sin(a) * (boeing ? 0.91 : 1),
          front + z * k,
        ];

        return [
          at(13, 0.998),
          at(2, 0.986),
          at(-2, 0.92),
          at(0, 0.84),
          at(13, 0.83),
        ];
      };

      b.smooth(() =>
        b.use(EDGE).loft(
          Array.from({ length: b.sides + 1 }, (_, i) => lip(i)),
          { caps: false }
        )
      );
      b.use(DARK).shell([ring(12, 0.88), ring(13, 0.88)], engineX);
    } else b.use(DARK).shell([ring(-1, 0.84), ring(0, 0.84)], engineX);
    b.use(ALLOY).shell([ring(90, 0.69), ring(121, 0.55)], engineX);
    b.use(DARK).shell([ring(121, 0.52), ring(122, 0.5)], engineX);
    b.use(EDGE).shell([ring(122, 0.31), ring(132, 0.06)], engineX);

    if (b.medium) b.use(EDGE).shell([ring(3, 0.04), ring(12, 0.21)], engineX);

    if (b.close) {
      b.use(EDGE).shell([ring(32, 1.003), ring(33, 1.002)], engineX);
      b.use(EDGE).shell([ring(68, 0.964), ring(69, 0.96)], engineX);

      for (let i = 0; i < 22; i++) {
        const point = (angle: number, r: number): Vec => [
          engineX + radius * r * Math.cos(angle),
          cy + radius * r * Math.sin(angle),
          front + 11 * k,
        ];

        const a = (i * Math.PI) / 11;
        b.use(0x505050).quad(
          [engineX, cy, front + 13 * k],
          point(a, 0.18),
          point(a + 0.24, 0.83),
          point(a + 0.35, 0.83),
          point(a + 0.38, 0.18)
        );
      }

      for (const u of [0.27, 0.5, 0.7]) {
        const y = (-33 + 47 * u) * k + 3;
        const z = root + (192 + Math.max(0, u - 0.35) * 143) * k;
        b.use(EDGE).shell(
          [
            [z - 49, 3, y - 6],
            [z, 4, y - 5],
            [z + 25, 0.6, y - 4],
          ],
          x * u
        );
      }
    }

    if (gear)
      wheels(
        b,
        sign * (boeing ? 76 : 101) * k,
        root + (boeing ? 181 : 170) * k,
        -30 * k,
        15 * k,
        sign * (boeing ? 76 : 101) * k
      );
  }

  if (gear) wheels(b, 0, (boeing ? 79 : 135) * k, -39 * k, 9 * k, 0);
}

// Dimensions follow the Q300 airport planning manual, figure 2-3,
// and ATR 72-600 three-view. The main wheels determine the different
// nacelle shapes: housed in the Dash engines, in the ATR's belly fairings.
function regional(b: AirframeBuilder, gear: boolean) {
  const dash = b.id === "dash";

  const shape: Section[] = dash
    ? [
        [0, 3, -32, 5],
        [7, 14, -29, 11],
        [22, 25, -23, 17],
        [64, 40, -12, 33],
        [105, 48, -1, 48],
        [137, 52, 0, 51],
        [575, 52, 0, 51],
        [667, 47, 5, 46],
        [788, 34, 16, 33],
        [912, 17, 28, 19],
        [944, 5, 34, 6],
      ]
    : [
        [0, 4, -19],
        [5, 13, -18, 10],
        [18, 24, -16, 18],
        [48, 39, -9, 32],
        [71, 47, -2, 45],
        [102, 51, 0, 49],
        [683, 51, 0, 49],
        [750, 46, 5, 43],
        [833, 34, 12, 34],
        [948, 16, 24, 16],
        [980, 4, 25, 6],
      ];

  b.body(b.medium ? shape : shape.filter((_, i) => ![1, 4, 7, 9].includes(i)));

  const span = (fleet[b.id].span / fleet[b.id].length) * 500;

  const wing: Chord[] = dash
    ? [
        [0, 49, 392, 492, 19],
        [154, 49, 392, 492, 17],
        [span - 8, 65, 431, 473, 6],
        [span, 65, 436, 472, 5],
      ]
    : [
        [0, 46, 404, 500, 20],
        [171, 47, 404, 500, 16],
        [span - 12, 59, 425, 479, 7],
        [span, 61, 432, 476, 5],
      ];

  flyingSurface(b, wing, WHITE);

  // Dark de-icing boots on the leading edges, and fairings on the
  // underside where the flap tracks extend past the trailing edge.
  if (b.medium) {
    for (const side of [-1, 1]) {
      for (const i of [1, 2]) {
        const boot = ([x, y, f, a, t]: Chord): Vec[] => {
          const chord = a - f;

          return [
            [side * x, y, f - 0.5],
            [side * x, y + t * 0.35, f + 0.04 * chord],
            [side * x, y - t * 0.12, f + 0.04 * chord],
          ];
        };

        b.use(DARK).loft([boot(wing[i - 1]), boot(wing[i])]);
      }

      if (!b.close) continue;

      for (const u of [0.21, 0.55, 0.79]) {
        const [, y0, , back, t] = wing[1],
          [, y1, , tip] = wing[2];

        const y = y0 + (y1 - y0) * u - t * 0.16;
        const z = back + (tip - back) * u;
        const x = side * (wing[1][0] + (span - wing[1][0]) * u);
        b.use(WING).shell(
          [
            [z - 42, 2, y],
            [z - 10, 3, y - 2],
            [z + 11, 1, y - 2],
          ],
          x
        );
      }
    }

    // The high wing blends into a crown above the cabin.
    b.use(WHITE).shell([
      [351, 18, 41, 5],
      [397, 48, 43, 15],
      [459, 49, 44, 14],
      [541, 23, 44, 6],
    ]);
  }

  if (dash) {
    fin(
      b,
      [
        [548, 42],
        [792, 91],
        [892, 223],
        [970, 219],
        [1000, 199],
        [931, 33],
        [786, 42],
      ],
      14
    );
    flyingSurface(
      b,
      [
        [0, 215, 890, 980, 12],
        [162, 215, 914, 978, 7],
        [169, 215, 919, 972, 4],
      ],
      WHITE
    );
  } else {
    fin(
      b,
      [
        [635, 42],
        [788, 82],
        [898, 203],
        [972, 203],
        [917, 34],
        [785, 43],
      ],
      14
    );
    flyingSurface(
      b,
      [
        [0, 192, 895, 983, 13],
        [133, 193, 918, 978, 7],
        [140, 193, 926, 977, 4],
      ],
      DARK
    );
    b.use(WING).shell([
      [303, 13, -36, 9],
      [368, 57, -41, 21],
      [452, 67, -41, 23],
      [531, 57, -39, 22],
      [619, 21, -34, 11],
    ]);
  }

  const rotor = fleet[b.id].rotors[0];

  for (const [sx, sy, sz] of rotor.hubs) {
    const x = sx * 1000,
      y = sy * 1000,
      z = 500 + sz * 1000;

    const side = Math.sign(x);
    b.use(DARK).shell(
      [
        [z - 25, 2, y],
        [z - 11, 10, y],
        [z + 4, 12, y],
      ],
      x
    );

    const pod: Section[] = dash
      ? [
          [z + 3, 14, y, 16],
          [z + 9, 18, y - 4, 22],
          [357, 19, 28, 27],
          [404, 19, 28, 29],
          [463, 18, 27, 29],
          [519, 17, 32, 26],
          [559, 9, 29, 12],
          [573, 2, 27, 3],
        ]
      : [
          [z + 3, 13, y, 15],
          [z + 11, 17, y - 4, 21],
          [377, 18, 36, 25],
          [421, 18, 37, 24],
          [464, 15, 42, 16],
          [521, 3, 46, 5],
        ];

    b.use(WHITE).shell(
      b.medium ? pod : [pod[0], pod[2], pod[3], pod[pod.length - 1]],
      x
    );

    if (!b.far) {
      b.use(DARK).shell(
        [
          [z + 4, 11, y - 14, 5],
          [z + 9, 13, y - 14, 7],
        ],
        x
      );

      if (b.medium) {
        const exhaust = x + side * 16;
        b.use(ALLOY).shell(
          [
            [375, 4, 45],
            [401, 7, 44],
            [426, 6, 40],
          ],
          exhaust
        );
        b.use(DARK).shell(
          [
            [426, 5, 40],
            [427, 5, 40],
          ],
          exhaust
        );

        if (dash)
          b.use(DARK).shell(
            [
              [554, 10, 29, 12],
              [575, 2, 27, 3],
            ],
            x
          );

        if (b.close) {
          // Follow the skin at the station, keeping the bands flush.
          for (const segment of [1, 2]) {
            const [a, r, y0, h0 = r] = pod[segment];
            const [end, r1, y1, h1 = r1] = pod[segment + 1];

            const at = (t: number): Section => [
              a + (end - a) * t,
              r + (r1 - r) * t + 0.16,
              y0 + (y1 - y0) * t,
              h0 + (h1 - h0) * t + 0.16,
            ];

            b.use(EDGE).shell([at(0.64), at(0.66)], x);
          }
        }
      }
    }

    if (gear)
      wheels(
        b,
        dash ? x : side * 75,
        458,
        dash ? 16 : -39,
        16,
        dash ? x : side * 49
      );
  }

  if (gear) wheels(b, 0, 69, -29, 11, 0);
}

// Textron 208B three-view. The cabin and belly pod are flat-sided with
// rounded corners, unlike the circular pressure vessels of the airliners.
// King Air 200. Stations are measured from the nose in the manual's side
// view. The centre section ends just outboard of the nacelles.
function kingAir(b: AirframeBuilder, gear: boolean) {
  const sections: Section[] = [
    [0, 5, -30, 7],
    [9, 19, -29, 14],
    [37, 33, -27, 24],
    [85, 45, -20, 33],
    [139, 52, -14, 41],
    [173, 57, -4, 55],
    [206, 60, 0, 66],
    [270, 61, 0, 67],
    [434, 61, 0, 67],
    [538, 60, 2, 65],
    [603, 55, 5, 58],
    [704, 44, 13, 43],
    [799, 29, 21, 29],
    [856, 18, 27, 19],
    [892, 9, 30, 10],
    [905, 2, 32, 3],
  ];

  b.body(
    b.medium
      ? sections
      : sections.filter((_, i) => ![1, 3, 5, 7, 8, 10, 12, 14].includes(i))
  );
  const span = (fleet.kingAir.span * 500) / fleet.kingAir.length;

  const wing: Chord[] = [
    [0, -48, 279, 449, 31],
    [171, -43, 292, 449, 29],
    [236, -39, 280, 449, 26],
    [279, -34, 301, 441, 22],
    [span - 16, 4, 323, 390, 10],
    [span - 6, 6, 328, 386, 8],
  ];

  flyingSurface(b, wing, WHITE, DARK);
  // Swept tip extensions on the Life Flight aircraft.
  const bend: Chord = [span - 2, 23, 344, 388, 5];
  flyingSurface(b, [[span - 6, 6, 328, 386, 8], bend], WHITE);

  for (const side of [-1, 1]) {
    // Above the bend the aerofoil thickness runs across the span.
    const tip = (
      x: number,
      y: number,
      front: number,
      back: number,
      w: number
    ): Vec[] => [
      [side * x, y, front],
      [side * (x + w), y, front + 6],
      [side * x, y, back],
      [side * (x - w), y, front + 6],
    ];

    b.use(0x989898).loft([
      tip(span - 2, 21, 342, 388, 2.8),
      tip(span, 61, 371, 390, 1.5),
    ]);
  }

  fin(
    b,
    [
      [542, 58],
      [751, 84],
      [805, 45],
      [692, 36],
    ],
    9
  );
  fin(
    b,
    [
      [728, 37],
      [748, 83],
      [843, 203],
      [970, 198],
      [899, 31],
    ],
    15
  );
  flyingSurface(
    b,
    [
      [0, 198, 839, 975, 14],
      [202, 199, 918, 998, 7],
      [210, 199, 926, 1000, 4],
    ],
    WHITE,
    DARK
  );
  b.use(WHITE).shell([
    [810, 1, 198],
    [841, 12, 198, 10],
    [911, 13, 198, 10],
    [985, 4, 198],
    [998, 2, 198],
  ]);
  const rotor = fleet.kingAir.rotors[0];

  for (const [sx, sy, sz] of rotor.hubs) {
    const x = sx * 1000,
      y = sy * 1000,
      z = 500 + sz * 1000;

    const pod: Section[] = [
      [z + 3, 19, y, 22],
      [z + 13, 26, y - 4, 29],
      [181, 32, -24, 37],
      [254, 32, -25, 39],
      [310, 30, -28, 34],
      [364, 23, -33, 24],
      [402, 14, -38, 14],
      [421, 3, -40, 4],
    ];

    b.painted(
      () => b.shell(b.medium ? pod : [pod[0], pod[2], pod[4], pod[7]], x),
      "nacelle"
    );
    b.use(ALLOY).shell(
      [
        [z - 38, 1, y],
        [z - 23, 10, y],
        [z - 4, 16, y],
        [z + 5, 16, y],
      ],
      x
    );

    if (b.far) continue;
    b.use(DARK).shell(
      [
        [z + 2, 13, y - 21, 7],
        [z + 10, 15, y - 22, 9],
      ],
      x
    );

    if (gear) {
      wheels(b, x, 369, -35, 18, x);

      if (b.medium) {
        for (const side of [-1, 1]) {
          const dx = x + side * 17;
          b.use(0x666666).slab(
            [
              [dx, -49, 296],
              [dx, -86, 296],
              [dx, -83, 400],
              [dx, -39, 400],
            ],
            [2, 0, 0]
          );
        }
      }
    }

    if (!b.medium) continue;

    for (const side of [-1, 1]) {
      const outlet = x + side * 37;
      b.use(ALLOY).cylinder([x + side * 23, -16, 173], [outlet, -15, 192], 7);
      b.cylinder([outlet, -15, 192], [outlet, -15, 224], 7);
      b.use(DARK).cylinder([outlet, -15, 224], [outlet, -15, 225], 5.6);
    }

    if (b.close) {
      b.use(EDGE).shell(
        [
          [z - 5, 16, y],
          [z - 3, 16.4, y],
        ],
        x
      );
      b.use(DARK).shell(
        [
          [z + 2, 18, y],
          [z + 4, 18, y],
        ],
        x
      );
    }
  }

  if (gear) wheels(b, 0, 35, -43, 20, 0, true);

  if (!b.medium) return;
  b.use(WHITE).slab(
    [
      [-2, 61, 545],
      [-2, 91, 565],
      [-2, 91, 575],
      [-2, 61, 567],
    ],
    [4, 0, 0]
  );
  b.use(ALLOY).cylinder([0, 61, 398], [0, 73, 407], 2);
  b.use(WHITE).shell([
    [279, 17, -53, 10],
    [337, 35, -60, 13],
    [448, 33, -60, 12],
    [490, 13, -57, 6],
  ]);

  if (!b.close) return;

  for (const side of [-1, 1]) {
    b.use(EDGE).cylinder([side * 6, 29, 140], [side * 9, 62, 205], 1.6);
    b.use(DARK).cylinder([side * 14, 32, 149], [side * 33, 47, 193], 1.2);
    b.use(ALLOY).cylinder([side * 21, -47, 63], [side * 21, -46, 35], 1.1);
  }
}

function caravan(b: AirframeBuilder) {
  const sections: Section[] = [
    [46, 30, -22, 26],
    [60, 42, -21, 32],
    [105, 55, -17, 37],
    [179, 62, -14, 40],
    [231, 66, 1, 57],
    [291, 70, 5, 63],
    [435, 70, 5, 63],
    [622, 68, 5, 56],
    [756, 47, 13, 36],
    [881, 25, 23, 28],
    [975, 13, 30, 17],
    [997, 4, 37, 6],
  ];

  const outline = ([z, w, y, h = w]: Section): Vec[] => {
    const n = b.close ? 24 : b.medium ? 16 : 8;

    const corner = (t: number) =>
      Math.sign(t) * Math.abs(t) ** (z < 180 || z > 725 ? 0.9 : 0.59);

    return Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) * 2 * Math.PI) / n;

      return [w * corner(Math.cos(a)), y + h * corner(Math.sin(a)), z];
    });
  };

  b.painted(() =>
    b.smooth(() =>
      b.loft(
        sections.flatMap((section, i) =>
          b.medium || ![1, 2, 4, 6, 9].includes(i) ? [outline(section)] : []
        )
      )
    )
  );
  b.sides = b.close ? 18 : b.medium ? 10 : 6;
  b.use(ALLOY).shell([
    [0, 1, -22],
    [18, 12, -22],
    [39, 17, -22],
    [51, 17, -22],
  ]);

  const pod: Section[] = [
    [176, 40, -42, 13],
    [199, 53, -69, 27],
    [224, 55, -81, 27],
    [512, 55, -81, 27],
    [618, 44, -58, 22],
    [676, 16, -34, 6],
  ];

  b.smooth(() => b.use(0x999999).loft(pod.map(outline)));
  flyingSurface(b, [
    [0, 58, 320, 478, 27],
    [351, 73, 335, 465, 20],
    [627, 87, 352, 449, 12],
  ]);
  flyingSurface(b, [
    [0, 35, 859, 998, 15],
    [248, 38, 891, 984, 7],
  ]);
  fin(
    b,
    [
      [701, 46],
      [881, 92],
      [947, 218],
      [998, 218],
      [995, 26],
    ],
    17
  );

  if (b.far) return;

  if (b.close) {
    b.use(ALLOY).cylinder([0, 25, 179], [0, 58, 231], 1.7);
    b.cylinder([0, 58, 231], [0, 63, 261], 1.7);
  }

  for (const side of [-1, 1]) {
    b.use(WING).cylinder([side * 57, -41, 372], [side * 284, 71, 435], 6);
    wheels(b, side * 139, 469, -46, 25, side * 57, true);

    if (!b.close) continue;
    b.use(EDGE).shell(
      [
        [432, 7, -47],
        [460, 19, -50, 10],
        [502, 4, -51],
      ],
      side * 65
    );

    for (const z of [224, 301, 446, 508])
      b.use(ALLOY).box([side * 54, -93, z], [side * 56, -67, z + 2]);
    b.use(DARK).shell(
      [
        [48, 14, -31, 9],
        [54, 17, -31, 10],
      ],
      side * 18
    );
  }

  wheels(b, 0, 101, -47, 20, 0, true);
}

export function createAircraft(
  id: DesignId,
  level: AircraftLevel,
  gear = false,
  registration = 0
) {
  const b = new AirframeBuilder(id, level, registration);
  const down = gear && !b.far;

  switch (id) {
    case "a320":
    case "a321":
    case "j320":
    case "j321":
    case "b738":
      airliner(b, down);
      break;
    case "atr":
    case "dash":
      regional(b, down);
      break;
    case "kingAir":
      kingAir(b, down);
      break;
    case "caravan":
      caravan(b);
      break;
    default:
      rotorcraft(b);
  }

  return b.build();
}
