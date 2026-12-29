import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Majestic Centre, the city's tallest. The council's block has its shape,
// and thick beams for the crown's poles, which are left out for the real thing:
// nine white poles with a lamp on the end of each, round a drum of ribbed metal
// on a round stair of glass. Here too are the bands of glass round its curved
// side, which the block's short lengths of wall can't take whole, the pale bands
// round the corner bay at the top, and at its foot the glass vault's hoops, the
// way in from Willis Street and the white truss over Boulcott Street.
//
// The floors and the poles' places are measured off the council's pictures. The
// rest is off photos on Wikimedia Commons: of January 2026 from Manners Street,
// 2023 from the foot of Boulcott Street, October 2026 of the way in, and one of
// 2016 close up to the crown. Wikipedia has it as a crown of lights on poles:
// I found no photo of it lit.
//
// Guessed: how bright the lamps are, how far the round bay stands out, which
// windows are lit, the drum's back, and the truss's bars.

const GLASSY = 0x9c9c9c;
const GRANITE = 0x585858;
const METAL = 0xa2a2a2;
const RIB = 0x868686;
const DARK = 0x444444;
const WHITE = 0xcccccc;
const SOFFIT = 0x969696;
const BLACK = 0x3e3e3e;

const PITCH = 3.697;
const head = (k: number) => 94.5 - PITCH * k;
const sill = (k: number) => 92.3 - PITCH * k;

/** The floor under the parapet is taller. */
const TOP: Span = [96.1, 100.15];

/** The curved side, left to right: the last of it stops short of the top. */
const CURVE: Place[] = [
  [-31.9, -32.1],
  [-33.1, -29.2],
  [-33.9, -25.8],
  [-34.4, -21.5],
  [-34.1, -18.1],
  [-33.2, -14.3],
  [-32, -11.2],
  [-30.2, -8.3],
  [-28.4, -6.1],
  [-26.4, -4.4],
  [-24.4, -3.05],
  [-21.9, -1.8],
  [-19.5, -1.1],
  [-17.1, -0.7],
  [-13.2, -0.6],
];

const LOWER: Place[] = [
  [-13.2, -0.6],
  [-9.5, -1.4],
  [-6.9, -2.45],
  [-4.2, -3.8],
  [-2.2, -5.5],
];

/** The round stair, and the way it faces. */
const STAIR: Place = [3.2, -9.4];
const FACING = 25;

/** The crown's middle. */
const CROWN: Place = [3.3, -9.35];

/** Where the poles end. */
const TIPS: Place[] = [
  [8.3, -20.8],
  [11.5, -18.2],
  [15, -13.8],
  [15.5, -9.1],
  [14.45, -4.4],
  [11.7, -0.4],
  [7.6, 2.05],
  [3, 2.5],
  [-1.95, 2.05],
];

/** A place round a middle, by degrees from east toward south. */
function round([x, z]: Place, degrees: number, radius: number): Place {
  const angle = (degrees * Math.PI) / 180;

  return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
}

/** Something round, that widens or narrows from its foot to its top. */
function drum(
  b: ModelBuilder,
  middle: Place,
  [from, to]: Span,
  sides: number,
  [r, low]: Span,
  [s, high]: Span
) {
  for (let i = 0; i < sides; i++) {
    const [a, c] = [i, i + 1].map((k) => from + ((to - from) * k) / sides);

    const at = (degrees: number, radius: number, y: number): Vec => {
      const [x, z] = round(middle, degrees, radius);

      return [x, y, z];
    };

    // It faces out, or up or down where it's flat.
    const flat = Math.sign(r - s) * (high === low ? 0 : 1);

    b.quad(
      [middle[0], (low + high) / 2 - flat * 0.01, middle[1]],
      at(a, r, low),
      at(c, r, low),
      at(c, s, high),
      at(a, s, high)
    );
  }
}

/** A square bar from `p` to `q`, however it lies. */
export function rod(b: ModelBuilder, p: Vec, q: Vec, half: number) {
  const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
  const flat = Math.hypot(dx, dz);

  const [x, z] =
    flat < 0.01 ? [half, 0] : [(-dz / flat) * half, (dx / flat) * half];

  // What stands up is square on plan, and what lies is square across.
  const up: Vec = flat < 0.01 ? [0, 0, half] : [0, half, 0];

  b.loft(
    [p, q].map((at) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]): Vec => [
        at[0] + x * i + up[0] * j,
        at[1] + up[1] * j,
        at[2] + z * i + up[2] * j,
      ])
    ),
    { caps: false }
  );
}

function crown(b: ModelBuilder) {
  // The drum's metal is in curved sheets, with ladders in the gaps.
  b.use(DARK);
  drum(b, CROWN, [0, 360], 24, [4.68, 101.35], [4.68, 106.5]);
  drum(b, CROWN, [0, 360], 24, [2.7, 100.7], [4.68, 101.35]);

  const sheets: Span[] = [
    [-82, -21],
    [-7, 56],
    [70, 133],
    [147, 264],
  ];

  for (const [from, to] of sheets) {
    const sides = Math.round((to - from) / 10);
    b.use(METAL);
    drum(b, CROWN, [from, to], sides, [4.86, 101.2], [4.86, 106.6]);
    drum(b, CROWN, [from, to], sides, [4.86, 106.6], [4.3, 106.62]);
    b.use(RIB);

    for (let a = from + 2; a < to; a += 4)
      drum(b, CROWN, [a, a + 1.6], 1, [4.89, 101.2], [4.89, 106.6]);
  }

  b.use(METAL);
  drum(b, CROWN, [0, 360], 30, [4.3, 106.6], [4.3, 110.3]);
  b.use(RIB);

  for (let a = 0; a < 360; a += 5)
    drum(b, CROWN, [a, a + 2], 1, [4.33, 106.6], [4.33, 110.3]);

  b.use(WHITE);

  for (const slot of [-14, 63, 140])
    for (let y = 102; y < 106.4; y += 0.85)
      drum(b, CROWN, [slot - 6, slot + 6], 1, [4.8, y], [4.8, y + 0.13]);

  for (const tip of TIPS) {
    const degrees =
      (Math.atan2(tip[1] - CROWN[1], tip[0] - CROWN[0]) * 180) / Math.PI;

    const [inner, outer] = [4.2, 12].map((r) => round(CROWN, degrees, r));
    b.use(WHITE);
    rod(b, [inner[0], 106.75, inner[1]], [outer[0], 107.55, outer[1]], 0.13);

    // Its lamp.
    b.use(0xd8d8d8, 0xffffff);
    const [x, z] = round(CROWN, degrees, 12.3);

    b.loft(
      [
        [-0.36, 0.14],
        [-0.18, 0.35],
        [0.18, 0.35],
        [0.36, 0.14],
      ].map(([up, radius]) =>
        Array.from({ length: 8 }, (_, i): Vec => {
          const [px, pz] = round([x, z], i * 45, radius);

          return [px, 107.6 + up, pz];
        })
      )
    );
  }
}

/** The round stair up the corner, that opens into balconies lower down. */
function stair(b: ModelBuilder, glass: PaneBuilder) {
  const sides = 9;
  const arc: Span = [FACING - 105, FACING + 105];

  const window = (radius: number, y: Span, lit: number) => {
    // From outside, left to right is back round from the south.
    for (let i = 0; i < sides; i++) {
      const [p, q] = [i, i + 1].map((k) =>
        round(STAIR, arc[1] - ((arc[1] - arc[0]) * k) / sides, radius)
      );

      const e = new Elevation(b, p, q);
      e.glaze(
        glass,
        { u: [0, e.length], y },
        {
          across: 1,
          rise: y[1] - y[0],
          lit,
          seed: Math.floor(y[0]) * 3 + (i >> 1),
        }
      );
    }
  };

  for (let k = -1; k < 16; k++) {
    const y: Span = k < 0 ? [96, 100.8] : [sill(k) - 0.1, head(k) + 0.1];
    window(k < 13 ? 2.42 : 2.16, y, 0.35);

    // The band of granite under it, and what's seen of that from below.
    const low = head(k + 1) + 0.1;
    b.use(GRANITE);
    drum(b, STAIR, arc, sides, [2.66, low], [2.66, y[0]]);

    b.use(k > 11 ? SOFFIT : GRANITE);
    drum(b, STAIR, arc, sides, [2.1, low - 0.001], [2.66, low]);
    b.use(k > 12 ? SOFFIT : GRANITE);
    drum(b, STAIR, arc, sides, [2.66, y[0]], [2.1, y[0] + 0.001]);

    if (k < 13) continue;

    // The balcony's glass, with a rail along it.
    b.use(0x8a8a8a);
    drum(b, STAIR, arc, sides, [2.6, y[0]], [2.6, y[0] + 0.5]);
    b.use(WHITE);
    drum(b, STAIR, arc, sides, [2.63, y[0] + 0.5], [2.63, y[0] + 0.57]);
  }

  // The wall on its other side, set back between it and the box: louvres where
  // the plant is.
  const beside = new Elevation(b, [3.95, -11.4], [5.9, -15.6]);

  for (let k = 0; k < 20; k++) {
    const y: Span = [sill(k), head(k)];
    b.use(GRANITE);

    beside.face(
      [
        [0, head(k + 1), 0.05],
        [beside.length, head(k + 1), 0.05],
        [beside.length, y[0], 0.05],
        [0, y[0], 0.05],
      ],
      [0, 0, 1]
    );

    beside.glaze(
      glass,
      { u: [0, beside.length], y },
      {
        across: k === 10 || k === 11 ? 5 : 3,
        rise: y[1] - y[0],
        lit: k === 10 || k === 11 ? 0 : 0.35,
      }
    );
  }

  // The granite pier it stands in, on the curve's side.
  b.use(GRANITE);

  for (const [p, q] of [
    [
      [-2.1, -5.5],
      [-0.3, -7.4],
    ],
    [
      [-0.3, -7.4],
      [1.8, -6.5],
    ],
  ] as const) {
    const e = new Elevation(b, p, q);

    e.face(
      [
        [0, 17.5, 0.06],
        [e.length, 17.5, 0.06],
        [e.length, 101.4, 0.06],
        [0, 101.4, 0.06],
      ],
      [0, 0, 1]
    );
  }
}

/** The curved side: glass from one end to the other, and paler glass between. */
function curve(b: ModelBuilder, glass: PaneBuilder) {
  const strip = (e: Elevation, [low, high]: Span) =>
    e.face(
      [
        [0, low, 0.06],
        [e.length, low, 0.06],
        [e.length, high, 0.06],
        [0, high, 0.06],
      ],
      [0, 0, 1]
    );

  const sides: { line: Place[]; first: number; top: number }[] = [
    { line: CURVE, first: -1, top: 103.05 },
    { line: LOWER, first: 3, top: 85.95 },
  ];

  for (const { line, first, top } of sides)
    for (let i = 1; i < line.length; i++) {
      const e = new Elevation(b, line[i - 1], line[i]);
      let over = top;

      for (let k = first; k < 22; k++) {
        // One floor's all metal, where the plant is.
        if (k === 10) continue;
        const y: Span = k < 0 ? TOP : [sill(k), head(k)];
        b.use(GLASSY);
        strip(e, [y[1], over]);
        over = y[0];

        e.glaze(
          glass,
          { u: [0, e.length], y },
          {
            across: Math.max(2, Math.round(e.length / 1.5)),
            rise: y[1] - y[0],
            lit: 0.35,
          }
        );
      }

      b.use(GLASSY);
      strip(e, [11.2, over]);
    }

  // The white edge where the top's cut away.
  b.use(WHITE);

  new Elevation(b, [-14.4, -0.5], [-13, -0.62]).block(
    [0.5, 1.4],
    [85.9, 103.1],
    0.3
  );
}

/** The pale bands round the glass bay over the box, on the harbour's side. */
function bay(b: ModelBuilder) {
  const line: Place[] = [
    [3.7, -16.7],
    [4.9, -19.4],
    [5.9, -19],
    [6.7, -20.9],
    [6.8, -21.5],
    [6.6, -22.1],
    [6.3, -22.7],
    [5.7, -23],
    [4, -23.7],
    [3.5, -22.7],
    [-3.5, -25.9],
    [-1.8, -30.3],
  ];

  b.use(WHITE);

  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);

    for (let k = -1; k < 3; k++) {
      const y = k < 0 ? 94.9 : sill(k) - 0.75;

      e.moulding(
        [-0.05, e.length + 0.05],
        [
          [0, y],
          [0.16, y],
          [0.16, y + 0.42],
          [0, y + 0.42],
        ],
        false
      );
    }
  }
}

/** The glass vault from the tower to Willis Street, end on: x, y and z. */
const VAULT: Vec[] = [
  [25.5, 14.2, 9.6],
  [26.8, 16.5, 6.5],
  [28.1, 17.7, 3.6],
  [29.5, 18.2, 0.7],
  [30.9, 17.7, -2.3],
  [32.2, 16.6, -5.2],
  [33.5, 14.2, -8.2],
];

function vault(b: ModelBuilder) {
  // Back toward the tower.
  const back = (p: Vec, m: number, up = 0): Vec => [
    p[0] - m * 0.912,
    p[1] + up,
    p[2] - m * 0.41,
  ];

  b.use(WHITE);

  for (let m = 0; m <= 26; m += 2.6)
    for (let i = 1; i < VAULT.length; i++)
      rod(
        b,
        back(VAULT[i - 1], m, 0.05),
        back(VAULT[i], m, 0.05),
        m ? 0.07 : 0.2
      );

  for (const p of [VAULT[1], VAULT[2], VAULT[4], VAULT[5]])
    rod(b, back(p, 0, 0.05), back(p, 25, 0.05), 0.06);

  // The way along the top of it, with a rail on each side.
  for (const [side, up] of [
    [0.45, 0],
    [-0.45, 0],
  ]) {
    const at = (m: number, y: number): Vec => {
      const [x, , z] = back(VAULT[3], m);

      return [x - side * 0.41, 18.2 + up + y, z + side * 0.912];
    };

    rod(b, at(0.6, 1.05), at(24, 1.05), 0.035);
    rod(b, at(0.6, 0.6), at(24, 0.6), 0.03);

    for (let m = 0.6; m <= 24; m += 2.6) rod(b, at(m, 0), at(m, 1.05), 0.035);
  }
}

/** The way in from Willis Street, between granite piers. */
function door(b: ModelBuilder) {
  const e = new Elevation(b, [22.6, 7.5], [30.3, -9.7]);
  const middle = 9.3;
  b.use(GRANITE);

  for (const u of [middle - 4.35, middle + 3.4])
    e.block([u, u + 0.95], [-7.6, 6.2], 0.8);

  b.use(0xb8b8b8);
  e.block([middle - 3.4, middle + 3.4], [-4.2, -3.5], 0.5);
  b.use(0x4c4c4c);
  const text = "THE MAJESTIC CENTRE";
  const size = 3.7 / widthOf(text, "slab");

  e.letters(text, [middle - 1.85, -3.85 - size / 2, 0.52], size, {
    font: "slab",
    flat: true,
  });

  // The glass canopy tips up from over the band to the street.
  b.use(WHITE);

  for (let i = 0; i < 6; i++) {
    const u = middle - 3.2 + (6.4 * i) / 5;
    rod(b, e.at([u, -3.4, 0.3]), e.at([u, -2.15, 2.4]), 0.06);
  }

  for (const [y, v] of [
    [-2.75, 1.45],
    [-2.1, 2.45],
  ])
    rod(b, e.at([middle - 3.6, y, v]), e.at([middle + 3.6, y, v]), 0.05);

  // The rails across the glass over it.
  for (const y of [-2.2, -0.9, 1.6, 4.1])
    e.block([middle - 3.4, middle + 3.4], [y, y + 0.16], 0.35);
}

/** The truss and the verandah up Boulcott Street. */
function truss(b: ModelBuilder) {
  const e = new Elevation(b, [-28.5, -4.6], [-18.7, 12.5]);
  const bays = 8;
  b.use(BLACK);
  e.block([0, e.length], [3.3, 3.85], 2.5);
  b.use(WHITE);

  for (const [y, v] of [
    [5.1, 1.5],
    [8.9, 0.3],
    [5.1, 0.25],
  ])
    rod(b, e.at([0, y, v]), e.at([e.length, y, v]), 0.07);

  for (let i = 0; i <= bays; i++) {
    const u = (e.length * i) / bays;
    rod(b, e.at([u, 5.1, 1.5]), e.at([u, 8.9, 0.3]), 0.05);
    rod(b, e.at([u, 5.1, 0.25]), e.at([u, 5.1, 1.5]), 0.05);

    if (i === bays) continue;
    const next = (e.length * (i + 1)) / bays;
    rod(b, e.at([u, 5.1, 1.5]), e.at([next, 8.9, 0.3]), 0.045);
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  crown(b);
  stair(b, glass);
  curve(b, glass);
  bay(b);
  vault(b);
  door(b);
  truss(b);

  return { solid: b.build(), glass: glass.build() };
}

/** Half as wide as the council's beams, that lie close over the box's wall. */
const HALF = 0.2;

/** The council's beam for a pole, from past its end to the drum. */
function beam(tip: Place) {
  const length = Math.hypot(tip[0] - CROWN[0], tip[1] - CROWN[1]);

  const [x, z] = [(tip[0] - CROWN[0]) / length, (tip[1] - CROWN[1]) / length];

  const corner = (out: number, side: number): Place => [
    CROWN[0] + x * out - z * side,
    CROWN[1] + z * out + x * side,
  ];

  return {
    outline: [
      corner(length + 0.4, HALF),
      corner(length + 0.4, -HALF),
      corner(3.4, -HALF),
      corner(3.4, HALF),
    ],
    high: 108.2,
  };
}

export const majesticCentre: Civic = {
  id: "majesticCentre",
  name: "The Majestic Centre",
  osm: 26513709,
  site: [1748599.3, 5427688.4, 9.6],
  gone: TIPS.map(beam),
  create: build,
};
