import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { around, cross, ledge, pane, ring } from "./stMaryOfTheAngels";
import type { Civic } from "./types";

// The Greek Orthodox Cathedral of the Annunciation in Hania Street:
// cream plaster in bays between flat strips, tall round-headed windows with
// brick round them and white bars, three gables with curved tops over dark
// triangles, and in the middle a ribbed metal dome on a drum of twelve windows.
//
// The council's 2022 model has the walls and roofs, and the drum and dome with
// twenty sides. The rest is set out in metres on its photos of each side, with
// the shapes from Tom Ackroyd's photo of it on Commons (2020). How far things
// stand out is a guess, as is the door under the canopy.

const CREAM = 0x919191;
const PALE = 0x9a9a9a;
const TRIM = 0x606060;
const WHITE = 0xb4b4b4;
const GLASS = 0x464646;
const GLOW = 0x4a4a4a;
const METAL = 0x868686;
const SEAM = 0x9a9a9a;
const DARK = 0x484848;
const IRON = 0x5a5a5a;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

/** The dome's foot, which heights are read down from. */
const TOP = 13.04;

const down = (metres: number) => TOP - metres;

const LOW = -2;

const MIDDLE: Place = [-0.21, 0.51];

const round = (u: number, half: number, [sill, top]: Span): Opening => ({
  u: around(u, half),
  y: [sill, top],
  rise: half,
});

/** A round-headed window: bricks round it, and white bars over its glass. */
function arched(
  wall: Elevation,
  u: number,
  [sill, top]: Span,
  half: number,
  rows: number,
  v = 0.04
) {
  const { b } = wall;
  b.use(TRIM);
  pane(wall, round(u, half + 0.12, [sill - 0.02, top + 0.12]), v);
  b.use(GLASS, GLOW);
  pane(wall, round(u, half, [sill, top]), v + 0.02);
  b.use(WHITE);

  const spring = top - half;
  const bar = 0.032;

  for (const x of [u - half + bar, u, u + half - bar])
    wall.skin(
      around(x, bar),
      [sill, x === u ? top - 0.03 : spring],
      v + 0.035,
      []
    );

  for (let i = 0; i <= rows; i++) {
    const y = sill + ((spring - sill) * i) / rows;
    wall.skin([u - half, u + half], [y, y + bar * 2], v + 0.04, []);
  }
}

/** A gable with a curved top, over two dark lights that taper to its feet. */
function gable(
  wall: Elevation,
  [l, r]: Span,
  {
    foot,
    apex,
    base,
    post,
    thick = 0.52,
    out = 0.13,
  }: {
    foot: number;
    apex: number;
    base: number;
    post: number;
    thick?: number;
    out?: number;
  }
) {
  const { b } = wall;
  const middle = (l + r) / 2;
  const half = (r - l) / 2;

  const curve = (u: number) =>
    apex - (apex - foot) * ((u - middle) / half) ** 2;

  const line = Array.from({ length: 11 }, (_, i): Span => {
    const u = l + ((r - l) * i) / 10;

    return [u, curve(u)];
  });

  // The thick curved top, over the roof behind it.
  b.use(PALE);
  wall.band(
    line.map(([u, y]): Span => [u, y + 0.1 - thick]),
    thick,
    out,
    -0.4
  );
  b.use(DARK);

  for (const side of [-1, 1]) {
    // From the post out to where the curve comes down to the base.
    const far = half * Math.sqrt((apex - thick - base) / (apex - foot)) - 0.1;

    const points = [0, 0.3, 0.6, 0.85].map((k): Span => {
      const u = middle + side * (post + (far - post) * k);

      return [u, curve(u) + 0.02 - thick];
    });

    wall.face(
      [
        [middle + side * post, base, 0.06],
        ...points.map(([u, y]) => [u, y, 0.06] as const),
        [middle + side * far, base, 0.06],
      ],
      [0, 0, 1]
    );
  }

  b.use(PALE);
  ledge(wall, [l, r], [base - 0.18, base], 0.1);
}

/** A flat strip between two bays. */
const strip = (wall: Elevation, u: number, high: number, half = 0.15) => {
  wall.b.use(PALE);
  wall.block(around(u, half), [LOW, high], 0.1, 0, "upright");
};

/** The front to the street, and the ends of the two arms. */
function gables(b: ModelBuilder) {
  const front = new Elevation(b, [-12, -12.63], [-15.95, -3.43]);
  gable(front, [2.63, 11.6], { foot: 8.3, apex: 9.8, base: 7.95, post: 0.85 });

  for (const u of [4.62, 7.45, 10.15])
    arched(front, u, [down(8.3), down(5.65)], 0.6, 3);

  // A round window over the middle one.
  b.use(PALE);
  front.disc(7.12, 8.62, 0.72, 0.09, { sides: 16 });
  b.use(GLASS, GLOW);
  front.disc(7.12, 8.62, 0.52, 0.11, { sides: 12 });

  for (const u of [2.8, 5.95, 8.8, 11.42]) strip(front, u, 7.8);

  // The canopy over the door, on two posts, and the lamp under it.
  b.use(PALE);
  front.block([5.2, 9.1], [4, 4.4], 2.9, 0);
  b.use(IRON);

  for (const u of [5.4, 8.9])
    front.block(around(u, 0.05), [LOW, 4], 2.7, 2.6, "upright");
  b.use(TRIM);
  front.skin([6.2, 8.4], [0.1, 3.2], 0.06, []);
  b.use(GLASS, 0x707070);

  for (const [l, r] of [
    [6.3, 7.25],
    [7.35, 8.3],
  ] as const)
    front.skin([l, r], [0.2, 3.1], 0.08, []);
  b.use(LAMP_OFF, LAMP);
  front.block(around(7.3, 0.25), [3.94, 4.02], 1.5, 1.1);
  b.use(0x929292);
  front.block([5, 9.3], [LOW, 0.05], 1.6, 0);
  front.block([4.8, 9.5], [LOW, -0.12], 2, 0);
  b.use(IRON);
  cross(front, [7.1, -0.14], 9.85, 1.05, 0.035);

  const north = new Elevation(b, [11.6, -3.52], [2.37, -7.37]);
  gable(north, [4.6, 14.1], { foot: 8.3, apex: 9.8, base: 7.75, post: 0.32 });

  for (const u of [7.1, 11.55])
    arched(north, u, [down(10.55), down(6)], 0.62, 5);

  const south = new Elevation(b, [-17.6, 1.12], [-8.48, 5.21]);
  // The council's roof is a plain pitched one here, that comes out over it.
  gable(south, [11.15, 19.9], {
    foot: 8.05,
    apex: 10.3,
    base: 7.35,
    post: 0.3,
    thick: 0.85,
    out: 0.52,
  });

  for (const u of [13.3, 17.65])
    arched(south, u, [down(10.95), down(6.5)], 0.62, 5);

  for (const [wall, l, r] of [
    [north, 4.6, 14.1],
    [south, 11.15, 19.9],
  ] as const) {
    const middle = (l + r) / 2;
    b.use(PALE);
    strip(wall, l + 0.2, 7.3, 0.2);
    strip(wall, middle, 7.9, 0.17);
    strip(wall, r - 0.2, 7.3, 0.2);
  }
}

/** The nave's two sides, three windows to each. */
function sides(b: ModelBuilder) {
  const north = new Elevation(b, [9.97, 0.7], [0.84, -3.4]);
  const south = new Elevation(b, [-16.58, -1.29], [-7.45, 2.8]);

  for (const [wall, l, r, windows, strips] of [
    [north, 14.43, 24.75, [15.95, 19.65, 23.2], [14.6, 17.8, 21.45, 24.55]],
    [south, 0, 11.2, [1.95, 5.6, 9.3], [0.2, 3.75, 7.45, 11]],
  ] as const) {
    for (const u of windows)
      arched(wall, u, [down(10.45), down(6.75)], 0.62, 4);

    for (const u of strips) strip(wall, u, 6.9, 0.13);
    b.use(PALE);
    ledge(wall, [l, r], [6.85, 7.1], 0.12);
    b.use(0x6a6a6a);
    // The gutter.
    ledge(wall, [l, r], [7.2, 7.38], 0.3, -0.1);
    b.use(PALE);
    ledge(wall, [l, r], [LOW, 0.85], 0.09);
  }

  // A round hood on brackets, on the wall between two windows.
  b.use(PALE);
  const at = 21.35;
  const spring = down(9.15);

  north.band(
    Array.from({ length: 9 }, (_, i): Span => {
      const angle = Math.PI * (1 - i / 8);

      return [at + Math.cos(angle) * 0.4, spring + Math.sin(angle) * 0.4];
    }),
    0.42,
    0.62,
    0
  );
  north.block([at - 0.82, at - 0.4], [spring - 0.75, spring], 0.62);
  north.block([at + 0.4, at + 0.82], [spring - 0.5, spring], 0.62);
}

/** The sides of the arms that face the street, with a window to each. */
function armSides(b: ModelBuilder) {
  const west = new Elevation(b, [-1.38, -8.86], [-5.49, 0.29]);

  arched(west, 1.8, [down(10.2), down(6.6)], 0.62, 4, 0.08);
  arched(west, 14.4, [down(10.2), down(6.6)], 0.62, 4, -0.43);
  b.use(PALE);
  west.block([-0.05, 0.3], [LOW, 7.3], 0.12, 0, "upright");
  west.block([15.45, 15.78], [LOW, 7.6], -0.38, -0.5, "upright");
}

/** The square under the drum, the drum's twelve windows, and the dome. */
function dome(b: ModelBuilder) {
  const [x, z] = MIDDLE;
  // Its windows are square to the nave.
  const [dx, dz]: Place = [0.9125, 0.409];

  // The square, a little off the drum's middle, and its flat top edge.
  const [east, west, south, north] = [4.8, -5.12, 5, -4.78];

  const place = (p: number, q: number): Place => [
    x + dx * p - dz * q,
    z + dz * p + dx * q,
  ];

  const square = [
    place(west, south),
    place(east, south),
    place(east, north),
    place(west, north),
  ];

  square.forEach((corner, i) => {
    const wall = new Elevation(b, corner, square[(i + 1) % 4]);
    b.use(PALE);
    wall.moulding(
      [-0.12, wall.length + 0.12],
      [
        [-0.1, 9.55],
        [0.14, 9.6],
        [0.14, 10.2],
        [-0.8, 10.28],
      ],
      false
    );
  });

  const sides = 24;
  const radius = 4.95;
  const turn = Math.atan2(dz, dx);
  const drum = ring(MIDDLE, radius, 0, sides, turn);

  drum.forEach(([p, , q], i) => {
    const [s, , t] = drum[(i + 1) % sides];
    const wall = new Elevation(b, [s, t], [p, q]);
    const wide = wall.length;
    b.use(CREAM);
    wall.skin([0, wide], [10, 13], 0, []);

    if (i % 2) {
      arched(wall, wide / 2, [down(2.62), down(0.62)], 0.5, 3, 0.05);

      return;
    }

    b.use(PALE);
    wall.block(around(wide / 2, 0.2), [10.2, 12.75], 0.09, 0, "upright");
    ledge(wall, [0, wide], [10.1, 10.4], 0.08);
  });

  // The dome, up from a lip over the drum.
  const rows: Span[] = [
    [4.9, 12.8],
    [5.16, 12.88],
    [5.16, 13.12],
    [5, 13.2],
    [4.94, 13.85],
    [4.76, 14.55],
    [4.46, 15.2],
    [4.02, 15.82],
    [3.44, 16.4],
    [2.72, 16.92],
    [1.88, 17.34],
    [0.95, 17.62],
    [0.04, 17.72],
  ];

  b.use(METAL);
  b.loft(
    rows.map(([r, y]) => ring(MIDDLE, r, y, sides, turn)),
    { caps: false }
  );

  // Its standing seams.
  b.use(SEAM);
  const ribs = rows.slice(3, -1);

  for (let i = 0; i < sides; i++) {
    const angle = ((i + 0.5) / sides) * Math.PI * 2 + turn;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];

    const line = ribs.map(
      ([r, y]) => [x + c * (r + 0.05), y + 0.03, z + s * (r + 0.05)] as const
    );

    for (let n = 1; n < line.length; n++) {
      const [p, q] = [line[n - 1], line[n]];
      const wide = 0.035;
      b.quad(
        [x, 12, z],
        [p[0] - s * wide, p[1], p[2] + c * wide],
        [p[0] + s * wide, p[1], p[2] - c * wide],
        [q[0] + s * wide, q[1], q[2] - c * wide],
        [q[0] - s * wide, q[1], q[2] + c * wide]
      );
    }
  }

  b.use(METAL);
  b.loft(
    [
      ring(MIDDLE, 0.5, 17.56, 8),
      ring(MIDDLE, 0.4, 17.82, 8),
      ring(MIDDLE, 0.05, 17.9, 8),
    ],
    { caps: false }
  );
  b.use(IRON);
  cross(new Elevation(b, place(0, -1), place(0, 1)), [1, 0], 17.86, 1.05, 0.04);
}

export const greekCathedral: Civic = {
  id: "greekCathedral",
  name: "Greek Orthodox Cathedral of the Annunciation",
  osm: 256920027,
  site: [1749298.8, 5426651.5, 4.9],
  create: () => {
    const b = new ModelBuilder();

    gables(b);
    sides(b);
    armSides(b);
    dome(b);

    return { solid: b.build() };
  },
};
