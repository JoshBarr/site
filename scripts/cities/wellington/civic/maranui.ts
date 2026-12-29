import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation } from "./elevation";
import { Front, type Spot } from "./joinery";
import { sign, widthOf } from "./letters";
import { along, type Place, unit } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Maranui Surf Life Saving Club on the beach at Lyall Bay, with the
// Maranui Cafe upstairs: white weatherboard boxes in steps, a tower over the
// road door with the name across it, and a bay window out over the sand.
//
// The road side's off Andrew McMillan's photo (2015), and the beach side off
// the club's own of it from the sand (about 2024). The council's 2022 block
// has all the boxes, the outside stair and the bay. It has nothing under the
// bay but a hole right through to the road, so that side's boarded over here.
//
// The billboard's as it was in 2015, less its pictures. The red and white
// letters are drawn plainer than the script they're in. How far the steps to
// the sand come out is off the council's 2025 aerial photo. What's behind the
// glass is made up.
//
// Set out on each wall by metres along it, up and out: see joinery.ts.

// Greys.
const WHITE = 0xdcdcdc;
const GROOVE = 0xa2a2a2;
const RED = 0x585858;
const DARK = 0x3a3a3a;
const POLE = 0xc8c8c8;

const CLEAR: Look = { tone: 0.12, day: 0.18, night: 0.08, mesh: 0 };

/**
 * A wall's line, moved out to clear the sills of the windows that are covered
 * up here, which stand 65 mm off it up close.
 */
const clear = (p: Place, q: Place): [Place, Place] => {
  const out = unit([p[1] - q[1], q[0] - p[0]]);

  return [along(p, out, 0.045), along(q, out, 0.045)];
};

/** White boards over a wall, with a line under each. */
function boards(front: Front, [l, r]: Spot, [low, high]: Spot) {
  front.panel(WHITE, [l, r], [low, high], 0.035);

  for (let y = low + 0.28; y < high - 0.1; y += 0.28)
    front.panel(GROOVE, [l, r], [y, y + 0.03], 0.045);
}

/** A window in white, in `lights`, with the red sill they all have. */
function window(
  front: Front,
  [l, r]: Spot,
  [low, high]: Spot,
  { lights = 1, across = 1, up = 1, lit = 0 }
) {
  front.window([l, r], [low, high], {
    trim: 0xe4e4e4,
    wide: 0.09,
    across: lights * across,
    up,
    lit,
    off: 0.045,
    sill: false,
  });

  for (let i = 1; i < lights; i++) {
    const u = l + ((r - l) * i) / lights;
    front.stick(0xe4e4e4, [u, low], [u, high], 0.1, { off: 0.045, deep: 0.08 });
  }

  front.box(RED, [l - 0.16, r + 0.16], [low - 0.1, low - 0.02], [0.04, 0.17]);
}

/** Letters laid on a wall leaning over, on a line that climbs. */
class Script extends ModelBuilder {
  constructor(
    private readonly onto: ModelBuilder,
    private readonly place: (along: number, up: number, off: number) => Vec
  ) {
    super();
  }

  override slab(outline: Vec[], thickness: Vec) {
    const at = ([x, y, z]: Vec) => this.place(x + y * 0.24, y + x * 0.16, z);

    const near = outline.map(at);

    const far = outline.map(([x, y, z]) =>
      at([x + thickness[0], y + thickness[1], z + thickness[2]])
    );

    this.onto.loft([near, far]);
  }
}

/** The tower: its name, the café's door, and what's over it. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const [start, end] = clear([-1.86, -5.86], [-5.82, -2.25]);
  const front = new Front(b, glass, start, end);
  const drawn = new Elevation(b, start, end);

  // The tall window's already glass. This is its frame.
  for (const u of [1.14, 2.1])
    front.stick(0xe4e4e4, [u, 2.62], [u, 7.68], 0.09, { deep: 0.06 });

  for (const y of [2.62, 7.68])
    front.stick(0xe4e4e4, [1.1, y], [2.14, y], 0.09, { deep: 0.06 });

  window(front, [3.18, 3.98], [5.5, 7.8], { across: 2, up: 4, lit: 0x8c8c8c });

  b.use(RED, 0x1c1c1c);
  const name = "Maranui";
  const size = 2.45 / widthOf(name);
  sign(
    new Script(b, (along, up, off) => front.at(1.2 + along, 9.02 + up, off)),
    name,
    [0, 0, 0.03],
    [1, 0],
    { size, weight: 0.2, depth: 0.1 }
  );
  drawn.letters("S.L.S.C.", [3.5, 8.86, 0.03], 0.34, {
    weight: 0.22,
    depth: 0.08,
  });

  // The café's sign, and the canopy with a lamp under it.
  front.box(DARK, [3.6, 4.94], [4.2, 4.84], [0.04, 0.13]);
  front.panel(0x5a5a5a, [3.65, 4.89], [4.25, 4.79], 0.135, 0x2c2c2c);
  b.use(0xe4e4e4, 0x505050);
  drawn.letters("Maranui", [4.1, 4.5, 0.125], 0.2, { flat: true, depth: 0.02 });
  drawn.letters("Cafe", [4.45, 4.3, 0.125], 0.2, { flat: true, depth: 0.02 });
  front.mould(
    0xb4b4b4,
    [2, front.length],
    [
      [0.03, 4],
      [1, 3.8],
      [1, 3.66],
      [0.03, 3.66],
    ]
  );
  front.box(0x808080, [4.05, 4.35], [3.61, 3.66], [0.4, 0.6], 0xffffff);

  // Red doors, one of them open.
  const [l, m, r] = [3.42, 4.2, 4.98];
  const [foot, top] = [0.7, 3.5];
  front.panel(0x3a3a3a, [m, r], [foot, top], 0.05, 0x9a9a9a);
  front.panel(RED, [l, m], [foot, top], 0.06);
  front.panel(0x343434, [l + 0.16, m - 0.16], [1.9, 3.3], 0.065, 0x707070);
  front.stick(0x5e5e5e, [l + 0.12, 1.75], [m - 0.12, 1.75], 0.06, {
    off: 0.06,
    deep: 0.02,
  });

  const leaf = new Front(
    b,
    glass,
    front.place(r, 0.08),
    front.place(5.42, 0.7)
  );

  leaf.box(RED, [0, leaf.length], [foot, top], [-0.05, 0]);
  leaf.panel(0x343434, [0.14, leaf.length - 0.14], [1.9, 3.3], 0.005, 0x303030);

  for (const u of [l - 0.05, r + 0.05])
    front.stick(0xe4e4e4, [u, foot], [u, top + 0.08], 0.1, { deep: 0.07 });

  front.stick(0xe4e4e4, [l - 0.1, top + 0.05], [r + 0.1, top + 0.05], 0.1, {
    deep: 0.07,
  });
}

/** Either side of the tower, and the low end with the billboard on it. */
function road(b: ModelBuilder, glass: PaneBuilder) {
  const left = new Front(b, glass, ...clear([7.4, -11.56], [-0.42, -4.28]));
  window(left, [6.3, 8.7], [5.6, 6.9], { lights: 4, up: 2, lit: 0x9a9a9a });
  window(left, [6.05, 7.72], [3.02, 3.94], {
    lights: 4,
    up: 2,
    lit: 0x606060,
  });
  window(left, [7.88, 9.55], [3.02, 3.94], {
    lights: 4,
    up: 2,
    lit: 0x606060,
  });

  const right = new Front(b, glass, ...clear([-4.34, -0.64], [-8.5, 3.24]));
  window(right, [2.42, 4.28], [5.6, 6.9], { lights: 3, up: 2, lit: 0x9a9a9a });
  window(right, [0.95, 2.74], [3, 3.94], { lights: 4, up: 2 });
  window(right, [2.86, 4.65], [3, 3.94], { lights: 4, up: 2 });

  left.box(DARK, [0.55, 5.6], [2.95, 4.8], [0.04, 0.14]);
  left.panel(0xb8b8b8, [0.68, 5.47], [3.55, 4.68], 0.145);
  left.panel(0x646464, [0.68, 5.47], [3.07, 3.55], 0.145);

  for (const [u, tone] of [
    [0.85, 0x8e8e8e],
    [2.42, 0x7a7a7a],
    [3.99, 0x969696],
  ])
    left.panel(tone, [u, u + 1.3], [3.68, 4.56], 0.15);
}

/** The bay window over the beach, on the block's own box. */
function bay(b: ModelBuilder, glass: PaneBuilder, wall: Front) {
  const plan: Spot[] = [
    [2.72, 0],
    [3.8, 1.03],
    [6.56, 1.03],
    [7.6, 0],
  ];

  const [low, sill, head, high] = [3.96, 5.2, 6.74, 7.04];

  for (let i = 1; i < plan.length; i++) {
    const [p, q] = [plan[i - 1], plan[i]].map(([u, off]) => wall.place(u, off));
    const face = new Front(b, glass, p, q);
    const long = face.length;
    boards(face, [0, long], [low, sill]);
    face.panel(0x343434, [0.06, long - 0.06], [sill, head], 0.05, 0x9a9a9a);
    glass.bay(face.station(0.06), face.station(long - 0.06), {
      bay: i,
      off: 0.09,
      foot: [sill, sill],
      head: [head, head],
      lookAt: { tone: 0.05, day: 0.66, night: 0.16, mesh: 0 },
    });

    for (const u of [0.06, long - 0.06])
      face.stick(0xe4e4e4, [u, sill], [u, head], 0.15, { deep: 0.09 });

    face.box(0xe4e4e4, [-0.02, long + 0.02], [head, high], [0.03, 0.13]);
    face.box(0xe4e4e4, [0, long], [sill, sill + 0.09], [0.03, 0.12]);
    face.box(RED, [-0.03, long + 0.03], [sill - 0.09, sill], [0.03, 0.16]);
  }

  // Its floor from below, as the block has none.
  b.use(0xb4b4b4);
  b.polygon(
    wall.at(5, 9, 0.5),
    plan.map(([u, off]) => wall.at(u, low, off))
  );
}

/** The beach side: windows, a red door and steps down to the sand. */
function beach(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Front(b, glass, ...clear([1.03, 8.95], [14.63, -3.77]));
  const [main, end] = [10.35, wall.length];
  boards(wall, [-0.07, main + 0.07], [-1.8, 8.98]);

  // Round the corners from there, and the walls over the terrace.
  for (const [p, q, foot] of [
    [[-2.18, 5.48], [1.01, 8.93], -1.8],
    [[-4.52, 7.65], [-2.18, 5.48], -1.8],
    [[8.62, 1.83], [8.44, 1.64], 5.1],
    [[8.44, 1.64], [5.43, -1.61], 5.1],
    [[5.43, -1.61], [7.84, -3.85], 5.1],
    [[7.84, -3.85], [4, -7.98], 5.1],
  ] as const) {
    const side = new Front(b, glass, ...clear(p, q));
    boards(side, [-0.07, side.length + 0.07], [foot, 8.98]);
    side.box(0xe8e8e8, [-0.1, side.length + 0.1], [8.94, 9.06], [-0.2, 0.1]);

    if (p[0] === -4.52)
      window(side, [0.7, 2.4], [2.1, 3.1], { lights: 4, up: 2, lit: 0x505050 });
  }

  boards(wall, [main + 0.07, end + 0.07], [-1.8, 5.1]);
  wall.box(0xe8e8e8, [-0.1, main + 0.1], [8.94, 9.06], [-0.2, 0.1]);
  wall.box(0xe8e8e8, [main, end + 0.1], [5.06, 5.18], [-0.2, 0.1]);
  wall.box(0xe4e4e4, [0, 9.2], [2.92, 3.02], [0.03, 0.12]);
  bay(b, glass, wall);

  window(wall, [1, 3.55], [0.52, 2.04], { lights: 4, lit: 0x606060 });
  window(wall, [7, 9.6], [0.52, 2.04], { lights: 4, across: 3, up: 4 });
  window(wall, [10.7, 12.1], [2.1, 3.9], { lights: 2, up: 2, lit: 0x707070 });
  window(wall, [14.6, 16], [2.1, 3.9], { lights: 2, up: 2 });

  // The door, half of it open, and the steps.
  const [l, m, r] = [4.4, 5.18, 5.96];
  const [foot, top] = [0.12, 2.24];
  wall.panel(0x333333, [l, m], [foot, top], 0.055, 0x6c6c6c);
  wall.panel(RED, [m, r], [foot, top], 0.07);

  for (const u of [m + 0.26, m + 0.52])
    wall.panel(DARK, [u - 0.01, u + 0.01], [foot, top], 0.075);

  for (const u of [l - 0.05, r + 0.05])
    wall.stick(0xe4e4e4, [u, foot], [u, top + 0.08], 0.1, { deep: 0.08 });

  wall.stick(0xe4e4e4, [l - 0.1, top + 0.05], [r + 0.1, top + 0.05], 0.1, {
    deep: 0.08,
  });

  const steps = 7;
  const drop = 1.5 / steps;

  for (let i = 0; i < steps; i++)
    wall.box(
      0x9a9a9a,
      [l - 0.1, r + 0.1],
      [foot - drop * (i + 1), foot - drop * i],
      [0.05, 0.42 + i * 0.27]
    );

  const [near, far] = [0.3, 0.42 + steps * 0.27];
  const line = (off: number) => foot + 0.05 - ((off - near) / 0.27) * drop;

  for (const u of [l - 0.14, r + 0.14]) {
    for (const off of [near, (near + far) / 2, far])
      wall.bar(
        0xe4e4e4,
        [u, line(off) - 0.4, off],
        [u, line(off) + 0.95, off],
        0.045
      );

    wall.bar(
      0xe4e4e4,
      [u, line(near) + 0.92, near],
      [u, line(far) + 0.92, far],
      0.045
    );

    for (let i = 1; i < 14; i++) {
      const off = near + ((far - near) * i) / 14;

      if (i === 7) continue;
      wall.bar(
        0xe4e4e4,
        [u, line(off) + 0.1, off],
        [u, line(off) + 0.9, off],
        0.018
      );
    }
  }
}

/** The café's terrace on the low roof, behind glass. */
function terrace(b: ModelBuilder, glass: PaneBuilder) {
  for (const [p, q, panes] of [
    [[8.75, 1.65], [11.25, -0.64], 3],
    [[11.25, -0.64], [7.9, -4.3], 4],
  ] as const) {
    const run = new Front(b, glass, p, q);

    for (let i = 0; i <= panes; i++) {
      const u = (run.length * i) / panes;
      run.bar(0xb0b0b0, [u, 5, 0], [u, 6.05, 0], 0.03);

      if (i)
        glass.bay(run.station((run.length * (i - 1)) / panes), run.station(u), {
          bay: i,
          off: 0,
          foot: [5.15, 5.15],
          head: [6, 6],
          lookAt: CLEAR,
        });
    }

    run.bar(0xb0b0b0, [0, 6.05, 0], [run.length, 6.05, 0], 0.03);
  }
}

/** Flagpoles at the corners over the beach, and the kitchen's red cowl. */
function roof(b: ModelBuilder) {
  b.sides = 6;
  b.use(POLE);

  for (const [x, z, high] of [
    [1.1, 8.6, 11.2],
    [8.1, 2.2, 11.5],
  ]) {
    b.cylinder([x, 8, z], [x, high, z], 0.05);
    b.cylinder([x, high, z], [x, high + 0.08, z], 0.09);
  }

  b.sides = 8;
  b.use(0x9a9a9a);
  b.cylinder([-3.7, 7.9, 6.2], [-3.7, 9.4, 6.2], 0.26);
  b.use(RED);
  b.cylinder([-3.7, 9.4, 6.2], [-3.6, 9.85, 6.1], 0.33);
}

export const maranui: Civic = {
  id: "maranui",
  name: "Maranui Surf Life Saving Club",
  osm: 556420547,
  site: [1750073.4, 5423007.2, 2.1],
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();

    tower(solid, glass);
    road(solid, glass);
    beach(solid, glass);
    terrace(solid, glass);
    roof(solid);

    return { solid: solid.build(), glass: glass.build() };
  },
};
