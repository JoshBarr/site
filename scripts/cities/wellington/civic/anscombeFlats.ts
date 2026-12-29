import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import {
  arc,
  box,
  casement,
  curved,
  type Frame,
  frame,
  level,
  patch,
  seamless,
  ribbon,
  type Window,
} from "./orientalParts";
import { PaneBuilder } from "./shapes";
import { run } from "./southParts";
import type { Civic } from "./types";

// Anscombe Flats, 212 Oriental Parade: the architect Edmund Anscombe's own
// block of 1937, four floors of cream plaster with darker grooved bands
// between the windows, glass that bends round its corner, and a stack of
// round-ended hoods over garages.
//
// Its front and corner are off four photos on Wikimedia Commons, by Lisa Maule
// and others, and one by the residents' association, measured against the
// council's blocks and its side photos of 2022. The terrace over the garages
// is off the aerial photo of 2025. Its back and roof are the council's block.
//
// Guessed: the windows low down on its two sides, that no photo shows, which
// go by the ones above them, and the drum on the roof, seen only from below.

const CREAM = 0x9e9e9e;
const PALE = 0xb0b0b0;
const BAND = 0x7a7a7a;
const GROOVE = 0x606060;
const PAINT = 0xc0c0c0;

/** Each floor's windows, by their sills, and how tall they all are. */
const SILLS = [2, 5.05, 8.1, 11.15] as const;
const TALL = 1.45;
const TOP = 14.38;

interface Kit {
  b: ModelBuilder;
  f: Frame;
  glass: PaneBuilder;
  /** Panes that bend round a corner. */
  bent: PaneBuilder;
}

/** Cream walls along a line, with a dark grooved band across each floor. */
function banded(
  { b, f }: Kit,
  line: readonly Span[],
  { foot = 0.6, top = TOP, sills = SILLS }: BandedLook = {}
) {
  const path = line.map(([u, v]) => f.place(u, v));
  let low = foot;

  for (const sill of [...sills, top]) {
    b.use(CREAM);
    run(b, path, [
      [0, low],
      [0.04, low],
      [0.04, Math.min(sill, top)],
      [0, Math.min(sill, top)],
    ]);

    if (sill >= top) break;

    b.use(BAND);
    run(
      b,
      path,
      [
        [0.012, sill],
        [0.012, sill + TALL],
      ],
      { ends: false }
    );
    b.use(GROOVE);

    for (const t of [1, 2, 3, 4, 5]) {
      const y = sill + (TALL * t) / 6;
      run(
        b,
        path,
        [
          [0.018, y - 0.016],
          [0.018, y + 0.016],
        ],
        { ends: false }
      );
    }

    low = sill + TALL;
  }
}

interface BandedLook {
  foot?: number;
  top?: number;
  sills?: readonly number[];
}

/** The rounded corner, from the side's end to the front. */
const CORNER = arc([-4.1, 14.9], [1.66, 1.98], [180, 90], 9);

/** The bay's walls, and the hood over each of its windows, point by point. */
const BAY: readonly Span[] = [
  [-0.67, 16.78],
  ...arc([-0.3, 17.2], [0.37, 0.37], [180, 90], 4),
  ...arc([4.32, 17.15], [0.4, 0.42], [90, 0], 4),
  [4.72, 16.55],
];

const HOOD: readonly Span[] = [
  [-1.4, 16.78],
  ...arc([-0.3, 17.05], [1.1, 1.18], [180, 90], 4),
  ...arc([4.32, 17], [0.98, 1.23], [90, 0], 4),
  [5.3, 16.55],
];

/** A hood: a cove that swells from the wall to a thin stepped lip. */
function hood({ b, f }: Kit, y: number) {
  const between = (t: number) =>
    BAY.map(([u, v], i): Span => [
      u + (HOOD[i][0] - u) * t,
      v + (HOOD[i][1] - v) * t,
    ]);

  const rings = [
    { at: between(0), y, tone: 0x8a8a8a },
    { at: between(0.2), y: y + 0.12, tone: 0x8a8a8a },
    { at: between(0.94), y: y + 0.2, tone: 0x8a8a8a },
    { at: between(0.94), y: y + 0.28, tone: CREAM },
    { at: between(1), y: y + 0.29, tone: CREAM },
    { at: between(1), y: y + 0.44, tone: PALE },
    { at: between(0.9), y: y + 0.45, tone: PALE },
    { at: between(0.9), y: y + 0.52, tone: PALE },
    { at: between(0), y: y + 0.54, tone: PALE },
  ];

  rings.slice(1).forEach((ring, k) => {
    const last = rings[k];
    b.use(ring.tone);

    for (let i = 1; i < BAY.length; i++) {
      const corners = [
        f.at(last.at[i - 1][0], last.y, last.at[i - 1][1]),
        f.at(last.at[i][0], last.y, last.at[i][1]),
        f.at(ring.at[i][0], ring.y, ring.at[i][1]),
        f.at(ring.at[i - 1][0], ring.y, ring.at[i - 1][1]),
      ] as const;

      // Every face looks away from the middle of the hood's own rim.
      b.quad(f.at(1.9, y + 0.27, 16.9), ...corners);
    }
  });
}

/** A little panel of pressed plaster: a pale strip, and scales along it. */
function pressed(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  e.b.use(PALE);
  patch(e, [l, r], [low, high], v);
  e.b.use(0x8a8a8a);

  const n = Math.max(1, Math.round((r - l) / 0.16));

  for (let i = 0; i < n; i++) {
    const u = l + ((r - l) * (i + 0.5)) / n;

    e.face(
      [
        [u - 0.05, low + 0.04, v + 0.005],
        [u + 0.05, low + 0.04, v + 0.005],
        [u, high - 0.03, v + 0.005],
      ],
      [0, 0, 1]
    );
  }
}

const STEEL: Window = {
  paint: PAINT,
  wide: 0,
  sill: 0,
  frame: 0.06,
  v: 0.03,
};

function front(kit: Kit) {
  const { b, f, glass, bent } = kit;
  const wall = f.front(16.88);
  const bay = f.front(17.57);
  const across = CORNER.slice(1);

  // The side, the corner and the front in one line, up to the bay.
  banded(kit, [[-5.73, 8.62], ...CORNER, [-0.62, 16.88]]);

  SILLS.forEach((sill, i) => {
    const y: Span = [sill, sill + TALL];
    const seed = 3.1 + i * 1.7;

    curved(b, f, bent, across, y, { paint: PAINT, seed });
    casement(
      wall,
      glass,
      { u: [-4.1, -3.22], y },
      { ...STEEL, bars: [0.5], rails: [0.34, 0.67], seed }
    );
    pressed(wall, [-4.1, -3.2], [sill - 0.2, sill - 0.05], 0.05);

    for (let k = 3; k < across.length; k++) {
      const e = f.wall(across[k - 1], across[k]);
      pressed(e, [0, e.length], [sill - 0.2, sill - 0.05], 0.05);
    }

    // The bay's own: bent glass, a casement, a wide pane and the same again.
    const room = seed + 40;
    curved(b, f, bent, BAY.slice(0, 6), y, { paint: PAINT, seed: room });
    curved(b, f, bent, BAY.slice(6), y, { paint: PAINT, seed: room });

    for (const u of [
      [-0.02, 0.62],
      [2.42, 3.04],
    ] satisfies Span[])
      casement(
        bay,
        glass,
        { u, y },
        { ...STEEL, rails: [0.42, 0.84], frame: 0.075, seed: room }
      );

    casement(
      bay,
      glass,
      { u: [0.62, 2.42], y },
      { ...STEEL, rails: [0.84], seed: room }
    );
    casement(
      bay,
      glass,
      { u: [3.04, 4.32], y },
      { ...STEEL, frame: 0.05, seed: room }
    );
    b.use(PAINT);
    patch(bay, [-0.3, -0.02], [sill, sill + 0.06], 0.1);
    pressed(bay, [0.8, 2.7], [sill - 0.32, sill - 0.12], 0.05);
    hood(kit, sill + TALL);
  });

  // The bay's cream walls, from each hood to the next window.
  const path = BAY.map(([u, v]) => f.place(u, v));
  b.use(CREAM);

  [0.6, ...SILLS.map((sill) => sill + TALL)].forEach((low, i) => {
    const high = SILLS[i] ?? TOP + 0.05;

    run(b, path, [
      [0, low],
      [0.03, low],
      [0.03, high],
      [-0.1, high],
    ]);
  });
  pressed(bay, [0.9, 3.3], [TOP - 0.28, TOP - 0.05], 0.05);

  // The pier on its right, and the plain side past the chimney.
  banded(kit, [
    [4.6, 16.6],
    [5.18, 16.6],
    [5.18, 14.9],
  ]);
  b.use(CREAM);
  box(b, f, [5.08, 5.8], [17.95, 18.22], [12.5, 14.98]);

  // Teeth along the edge of its roof, round the corner.
  const rim: Span[] = [[-5.73, 12.4], ...CORNER, [-1.75, 16.88]];

  for (let i = 1; i < rim.length; i++) {
    const e = f.wall(rim[i - 1], rim[i]);
    const n = Math.max(1, Math.round(e.length / 0.19));
    b.use(PALE);
    patch(e, [0, e.length], [TOP - 0.24, TOP], 0.05);
    b.use(0x7e7e7e);

    for (let k = 0; k < n; k++) {
      const u = (e.length * (k + 0.5)) / n;
      patch(e, [u - 0.045, u + 0.045], [TOP - 0.2, TOP - 0.05], 0.056);
    }
  }
}

/** The sides: hoods and small windows on the left, plain ones on the right. */
function sides(kit: Kit) {
  const { b, f, glass } = kit;
  const left = f.left(-5.73);
  const small: Window = { ...STEEL, bars: [0.5], rails: [0.67] };

  for (const sill of SILLS) {
    const head = sill + TALL;

    for (const u of [
      [9.7, 10.35],
      [12.5, 13.15],
    ] satisfies Span[]) {
      casement(left, glass, { u, y: [sill + 0.25, head - 0.05] }, small);
      b.use(CREAM);
      patch(left, u, [sill - 0.02, sill + 0.24], 0.03);
    }

    left.moulding(
      [8.75, 14.3],
      [
        [0, head],
        [0.16, head + 0.1],
        [0.76, head + 0.18],
        [0.8, head + 0.4],
        [0, head + 0.46],
      ]
    );
  }

  const near = f.wall([5.17, 12.58], [5.15, 8.6]);
  const far = f.wall([4.99, 6.03], [4.79, -2.2]);

  for (const { e, line, across } of [
    {
      e: near,
      line: [
        [5.17, 12.58],
        [5.15, 8.6],
      ] satisfies Span[],
      across: [[2.45, 3.55]] satisfies Span[],
    },
    {
      e: far,
      line: [
        [4.99, 6.03],
        [4.79, -2.2],
      ] satisfies Span[],
      across: [
        [0.05, 1.15],
        [5.5, 6.6],
      ] satisfies Span[],
    },
  ]) {
    const tall = e === far;
    banded(kit, line, {
      top: tall ? 17.32 : TOP,
      sills: tall ? [...SILLS, 14.2] : SILLS,
      foot: -1,
    });

    for (const sill of SILLS)
      for (const u of across)
        casement(
          e,
          glass,
          { u, y: [sill + 0.05, sill + TALL] },
          { ...STEEL, bars: [0.5], rails: [0.5] }
        );
  }

  // The stairs' small windows, halfway between the floors.
  for (const y of [1.3, 4.35, 7.4, 10.45, 13.5])
    casement(far, glass, { u: [3.3, 3.95], y: [y, y + 1.1] }, STEEL);

  casement(far, glass, { u: [5.5, 6.6], y: [14.5, 15.9] }, STEEL);
  casement(far, glass, { u: [0.3, 1.1], y: [14.95, 15.65] }, STEEL);

  // Windows with sills on the plain wall at the back of the other side.
  const back = f.left(-5.47);

  for (const y of [2.8, 5.9, 9])
    casement(
      back,
      glass,
      { u: [-1.8, -0.15], y: [y, y + 1.5] },
      { ...STEEL, bars: [0.5], sill: 0.16 }
    );
}

/** The drum of glass on the roof, under a thin round slab. */
function drum({ b, f, bent }: Kit) {
  const line = arc([0, 12.9], [3.25, 3.6], [172, 8], 11);

  curved(b, f, bent, line, [14.6, 16.3], { paint: 0x8c8c8c, seed: 77 });

  const path = line.map(([u, v]) => f.place(u, v));
  b.use(PALE);
  run(b, path, [
    [0, 16.3],
    [0.5, 16.42],
    [0.55, 16.5],
    [0.55, 16.72],
    [0, 16.86],
  ]);

  // The roof terrace's glass screen, by its rail and its posts.
  const rail: Span[] = [
    [-5.4, 9],
    ...arc([-4.1, 14.9], [1.3, 1.6], [180, 90], 5),
    [-0.9, 16.5],
    [-0.1, 17.2],
    [4.1, 17.2],
    [4.4, 16.7],
  ];

  b.use(0x8c8c8c);

  rail.slice(1).forEach((q, i) => {
    const e = f.wall(rail[i], q);

    for (const way of [-1, 1])
      e.face(
        [
          [0, 15.36, 0],
          [e.length, 15.36, 0],
          [e.length, 15.4, 0],
          [0, 15.4, 0],
        ],
        [0, 0, way]
      );

    e.block([-0.02, 0.02], [14.3, 15.36], 0.02, -0.02, "upright");
  });
}

/** Pierced blocks in two rows: a bow tie of bars in each. */
function pierced(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = e;
  const n = Math.max(1, Math.round((r - l) / 0.62));
  const [wide, tall] = [(r - l) / n, (high - low) / 2];
  b.use(0x4a4a4a);
  patch(e, [l, r], [low, high], v);
  b.use(PALE);

  for (let i = 0; i < n; i++)
    for (const row of [0, 1]) {
      const u = l + wide * i;
      const y = low + tall * row;
      const [m, h] = [u + wide / 2, y + tall / 2];

      for (const [from, to] of [
        [
          [u, y],
          [m - 0.12, h],
        ],
        [
          [u, y + tall],
          [m - 0.12, h],
        ],
        [
          [m + 0.12, h],
          [u + wide, y],
        ],
        [
          [m + 0.12, h],
          [u + wide, y + tall],
        ],
        [
          [m - 0.14, h],
          [m + 0.14, h],
        ],
      ] satisfies [Span, Span][])
        ribbon(e, [from, to], 0.045, v + 0.012);
    }

  for (const y of [low, low + tall, high])
    patch(e, [l, r], [y - 0.03, y + 0.03], v + 0.016);

  for (let i = 0; i <= n; i++) {
    const u = l + wide * i;
    patch(e, [u - 0.025, u + 0.025], [low, high], v + 0.014);
  }
}

/** The garages at the footpath, and the terrace on their roof. */
function garages({ b, f }: Kit) {
  const [l, r, v] = [-6.75, 5.75, 18.88];
  const e = f.front(v);
  const [foot, deck, top] = [-4.1, 0.75, 1.55];
  const head = -0.25;

  const doors: readonly Span[] = [
    [-5.65, -3.4],
    [-2.65, -0.3],
    [0.95, 4.05],
  ];

  b.use(CREAM);
  e.skin(
    [l, r],
    [foot, deck],
    0,
    doors.map((u) => ({ u, y: [foot, head] })),
    -0.3
  );

  patch(f.left(l), [13.5, v], [foot, top], 0);
  patch(f.right(r), [-v, -14.95], [foot, top], 0);
  b.use(0x707070);
  level(
    b,
    f,
    [
      [l, 13.5],
      [r, 13.5],
      [r, v],
      [l, v],
    ],
    deck
  );

  for (const [p, q] of doors) {
    b.use(0x484848);
    patch(e, [p, q], [foot, head], -0.26);
    b.use(0x3c3c3c);
    const n = Math.round((q - p) / 0.17);

    for (let i = 1; i < n; i++) {
      const at = p + ((q - p) * i) / n;
      patch(e, [at - 0.012, at + 0.012], [foot, head], -0.25);
    }

    b.use(CREAM);
    e.surround({ u: [p, q], y: [foot, head] }, 0.14, 0.05);
    e.surround({ u: [p, q], y: [foot, head] }, 0.06, 0.09);
  }

  // Flutes down the piers between the doors.
  b.use(0x7e7e7e);

  for (const u of [-3.02, 0.32, 4.45])
    for (const off of [-0.09, 0, 0.09])
      patch(e, [u + off - 0.018, u + off + 0.018], [foot, head], 0.01);

  // The cornice, with a fringe of teeth along its lip.
  b.use(CREAM);
  e.moulding(
    [l - 0.06, r + 0.06],
    [
      [0, 0.32],
      [0.08, 0.36],
      [0.1, 0.46],
      [0.24, 0.55],
      [0.28, 0.6],
      [0.28, 0.84],
      [0, 0.86],
    ]
  );
  b.use(PALE);
  patch(e, [l - 0.06, r + 0.06], [0.62, 0.84], 0.284);
  b.use(0x7e7e7e);

  for (let u = l + 0.05; u < r; u += 0.15)
    patch(e, [u - 0.03, u + 0.03], [0.62, 0.79], 0.29);

  // Solid piers, and pierced blocks between them.
  const gaps: readonly Span[] = [
    [-5.2, -3.7],
    [-2.7, -0.35],
    [0.9, 3.7],
  ];

  const edges = [l, ...gaps.flat(), r];
  b.use(CREAM);

  for (let i = 0; i < edges.length; i += 2)
    box(b, f, [edges[i], edges[i + 1]], [deck, top], [v - 0.32, v - 0.02]);

  for (const gap of gaps) {
    b.use(CREAM);
    box(b, f, gap, [deck, 0.92], [v - 0.28, v - 0.08]);
    box(b, f, gap, [1.38, 1.46], [v - 0.28, v - 0.08]);
    patch(
      f.wall([gap[1], v - 0.26], [gap[0], v - 0.26]),
      [0, gap[1] - gap[0]],
      [0.92, 1.38],
      0
    );
    pierced(e, gap, [0.92, 1.38], -0.14);
  }

  for (let i = 0; i < edges.length; i += 2)
    pressed(
      e,
      [edges[i] + 0.06, edges[i + 1] - 0.06],
      [top - 0.14, top - 0.02],
      -0.01
    );

  b.use(0x585858);
  e.letters("ANSCOMBE", [4.62, 0.06, 0.01], 0.15, { depth: 0.01, flat: true });
  e.letters("212", [5.4, 0.03, 0.01], 0.17, { depth: 0.01, flat: true });
}

export const anscombeFlats: Civic = {
  id: "anscombe-flats",
  name: "Anscombe Flats",
  osm: 419992819,
  site: [1750138.2, 5427296.7, 8.6],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const bent = new PaneBuilder();
    const kit = { b, f: frame(b, -102), glass, bent };

    front(kit);
    sides(kit);
    drum(kit);
    garages(kit);

    return { solid: b.build(), glass: seamless(glass, bent) };
  },
};
