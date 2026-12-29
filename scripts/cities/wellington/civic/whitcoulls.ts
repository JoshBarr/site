import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { column, pediment, scroll, turned } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, patch, rim, sheet } from "./officeFronts";
import { type Look, PaneBuilder } from "./shapes";
import { hanging } from "./shopParts";
import type { Civic } from "./types";

// The old Whitcombe and Tombs bookshop at 312 Lambton Quay, of 1908, later
// Whitcoulls: a white front in five bays, with arched windows under round
// gables at the ends and pairs of tall columns either side of the middle. It's
// a front on the council's block.
//
// The front is off photos on Wikimedia Commons by HarveyMW (2012), Itineris55
// (2022) and Andykatib (23 December 2026, for the shops, the glass verandah
// and the signs as they are now), set out by the council's own of 2022. Only
// the window at the right-hand end has a balustrade, as in life.
//
// Guessed: how far each part stands out, the ornament's detail, and what's
// inside the shop windows. The posters in them are left out.

const WHITE = 0x9c9c9c;
const TRIM = 0xa8a8a8;
const LINE = 0x747474;
const STEEL = 0x3c3c3c;
const SHOP = 0x3e3e3e;
const GILT = 0x747474;

const PANES: Look = { tone: 0.04, day: 0.6, night: 0.14, mesh: 0 };

const LONG = 21.7;
const MIDDLE = LONG / 2;
const STREET = -14.2;

/** The wall's face, out from the block's. */
const FACE = 0.36;

/** How far each bay's middle is from the front's. */
const [SECOND, END] = [4.75, 8.42];

const both = [-1, 1];

/** The windows, dark steel with thick bars. */
function windows(e: Elevation, glass: PaneBuilder) {
  const row = (y: Span, half: number, at: readonly number[], rise = 0) =>
    at.map((d): Opening => ({ u: around(MIDDLE + d, half), y, rise }));

  const holes = [
    ...row([-4.95, -1.95], 1.08, [-END, -SECOND, 0, SECOND, END]),
    ...row([-0.4, 2.2], 1.08, [-END, -SECOND, 0, SECOND]),
    ...row([0.4, 2.2], 1.08, [END]),
    ...row([4.02, 6.45], 1.08, [-SECOND, SECOND]),
    ...row([4.02, 6.78], 1.1, [-END, 0, END], 1.1),
  ];

  const { b } = e;
  b.use(WHITE);
  e.skin([0, LONG], [-7.3, 8.02], FACE, holes);

  for (const hole of holes) {
    const { u, y, rise } = hole;
    e.glaze(glass, hole, {
      v: 0.13,
      across: 1,
      lit: 0.55,
      glow: 0x86,
      look: PANES,
    });
    b.use(STEEL);
    const spring = rise ? y[1] - rise : y[1];

    for (const [k, half] of [
      [0, 0.09],
      [1, 0.055],
      [2, 0.055],
      [3, 0.09],
    ]) {
      const at = u[0] + ((u[1] - u[0]) * k) / 3;

      // Bars under an arch stop where it does.
      const top = rise && k % 3 === 0 ? spring : rise ? y[1] - 0.09 : y[1];
      patch(e, around(at, half), [y[0], top], 0.16);
    }

    for (const t of [0, 0.36, 0.7]) {
      const at = y[0] + (y[1] - y[0]) * t;
      patch(e, u, around(at, t ? 0.04 : 0.09), 0.165);
    }

    if (rise) rim(e, head(hole), -0.1, 0.165);
    else patch(e, u, [y[1] - 0.09, y[1]], 0.165);
  }
}

/** A pier cut into bands, as if of long stones. */
function banded(e: Elevation, u: Span, y: Span, v: number, back = FACE) {
  const { b } = e;
  b.use(WHITE);
  e.block(u, y, v, back, "upright");
  b.use(LINE);

  const n = Math.round((y[1] - y[0]) / 0.4);

  for (let i = 1; i < n; i++)
    patch(e, u, around(y[0] + ((y[1] - y[0]) * i) / n, 0.024), v + 0.006);
}

/** A cornice, `from` m out at its back, with blocks under its shelf. */
function cornice(
  e: Elevation,
  u: Span,
  [low, high]: Span,
  from: number,
  out: number
) {
  const { b } = e;
  const tall = high - low;
  const at = (t: number) => low + tall * t;
  b.use(TRIM);
  e.moulding(u, [
    [from - 0.05, low],
    [from + 0.08, low],
    [from + 0.08, at(0.26)],
    [from + out * 0.3, at(0.48)],
    [from + out * 0.84, at(0.52)],
    [from + out * 0.86, at(0.74)],
    [from + out, at(0.9)],
    [from + out, high],
    [0, high + 0.03],
  ]);
  e.row(
    [u[0] + 0.05, u[1] - 0.05],
    [at(0.28), at(0.5)],
    from + out * 0.66,
    0.34,
    0.15,
    from + 0.04
  );
}

/** Two rings, a drop and leaves to each side, over a window. */
function ornament(e: Elevation, u: number, y: number, size: number) {
  const { b } = e;
  b.use(TRIM);
  e.block(
    around(u, size * 1.5),
    [y - size * 0.34, y + size * 0.3],
    FACE + 0.05,
    FACE
  );
  e.disc(u, y, size * 0.5, FACE + 0.14, { sides: 8, back: FACE });
  b.use(LINE);

  for (const side of both) {
    e.disc(u + side * size * 0.84, y, size * 0.17, FACE + 0.055, { sides: 6 });
    e.disc(u + side * size * 1.22, y, size * 0.12, FACE + 0.055, { sides: 6 });
  }

  e.disc(u, y, size * 0.26, FACE + 0.145, { sides: 8 });
}

/** The floor over the shops. */
function first(e: Elevation) {
  const { b } = e;

  // The ledge over the verandah, and the plain wall on it.
  b.use(TRIM);
  e.moulding(
    [0, LONG],
    [
      [0, -7.75],
      [0.42, -7.7],
      [0.5, -7.45],
      [0.72, -7.3],
      [0.74, -7.12],
      [FACE, -7.02],
    ]
  );
  e.moulding(
    [0, LONG],
    [
      [FACE, -5.4],
      [FACE + 0.1, -5.36],
      [FACE + 0.12, -5.24],
      [FACE, -5.18],
    ]
  );

  for (const side of both) {
    const at = (d: number) => MIDDLE + side * d;

    const span = (near: number, far: number): Span =>
      side > 0 ? [at(near), at(far)] : [at(far), at(near)];

    banded(e, span(1.36, 3.45), [-5.2, -2], FACE + 0.12);
    banded(e, span(6.02, 6.4), [-5.2, -2], FACE + 0.06);
    b.use(TRIM);
    e.block(span(1.3, 3.5), [-7, -5.2], FACE + 0.16, FACE);

    // Columns stand before the end bays, their feet wrapped in blocks.
    for (const d of [6.88, 10.02]) {
      const u = at(d);
      const v = FACE + 0.3;
      b.use(WHITE);
      e.block(around(u, 0.46), [-7, -5.35], v + 0.38, FACE);
      e.block(around(u, 0.5), [-5.35, -5.2], v + 0.42, FACE);
      e.block(around(u, 0.36), [-5.2, -2], FACE + 0.1, FACE, "upright");

      for (const y of [-5.12, -4.58, -4.04])
        e.block(around(u, 0.38), [y, y + 0.44], v + 0.34, FACE);

      turned(
        e,
        [u, v],
        [
          [-5.2, 0.28],
          [-3.55, 0.28],
          [-3.5, 0.32],
          [-3.42, 0.28],
          [-2.42, 0.245],
          [-2.36, 0.3],
          [-2.28, 0.26],
          [-2.2, 0.34],
        ]
      );
      e.block(around(u, 0.38), [-2.2, -2], v + 0.36, FACE);
    }

    // Brackets under the tall columns, with a shield between each two.
    b.use(TRIM);

    for (const d of [1.9, 2.92]) {
      scroll(e, at(d), [-3.1, -1.98], 0.2, 0.42, FACE + 0.1);
      b.use(LINE);
      patch(e, around(at(d), 0.05), [-2.5, -2.1], FACE + 0.53);
      b.use(TRIM);
    }

    shield(e, at(2.41), -3.95);
  }

  // Its cornice comes forward over the middle and the ends.
  const low = -1.98;
  const high = -0.72;
  cornice(e, [MIDDLE - 3.62, MIDDLE + 3.62], [low, high], FACE + 0.3, 0.62);

  for (const side of both) {
    const [p, q] = [6.36, MIDDLE].map((d) => MIDDLE + side * d);
    cornice(e, p < q ? [p, q] : [q, p], [low, high], FACE + 0.32, 0.66);
    const [s, t] = [3.62, 6.36].map((d) => MIDDLE + side * d);
    cornice(e, s < t ? [s, t] : [t, s], [low, high], FACE, 0.42);
  }
}

/** A gilt shield with a crown on it, round a white egg. */
function shield(e: Elevation, u: number, y: number) {
  const { b } = e;
  const v = FACE + 0.12;

  const oval = (wide: number, tall: number, lift: number, out: number) =>
    sheet(
      e,
      Array.from({ length: 10 }, (_, i): Span => {
        const turn = (i / 10) * Math.PI * 2;

        return [u + Math.cos(turn) * wide, y + lift + Math.sin(turn) * tall];
      }),
      out
    );

  b.use(GILT);
  oval(0.4, 0.56, 0, v + 0.06);
  e.shape(
    [
      [u - 0.24, y + 0.52],
      [u + 0.24, y + 0.52],
      [u + 0.3, y + 0.8],
      [u, y + 0.9],
      [u - 0.3, y + 0.8],
    ],
    v + 0.1,
    v
  );
  e.shape(
    [
      [u - 0.22, y - 0.44],
      [u, y - 0.86],
      [u + 0.22, y - 0.44],
    ],
    v + 0.08,
    v
  );
  b.use(0x565656);
  oval(0.27, 0.4, 0, v + 0.07);
  b.use(0xb0b0b0);
  oval(0.18, 0.28, 0, v + 0.09);
}

/** The two floors over that, tied together by the tall columns. */
function upper(e: Elevation) {
  const { b } = e;

  for (const side of both) {
    const at = (d: number) => MIDDLE + side * d;

    const span = (near: number, far: number): Span =>
      side > 0 ? [at(near), at(far)] : [at(far), at(near)];

    b.use(TRIM);
    e.block(span(1.42, 3.5), [-0.72, 0.42], FACE + 0.72, FACE);
    e.block(span(1.34, 3.58), [0.42, 0.56], FACE + 0.8, FACE);
    b.use(WHITE);
    e.block(span(1.52, 3.4), [0.56, 6.6], FACE + 0.1, FACE, "upright");

    for (const d of [1.98, 2.94])
      column(e, at(d), [0.56, 6.62], {
        tone: TRIM,
        radius: 0.34,
        v: FACE + 0.36,
        fluted: false,
      });

    // Banded piers either side of the end bays, on blocks.
    for (const [near, far] of [
      [6.36, 7.06],
      [9.78, 10.72],
    ]) {
      banded(e, span(near, far), [0.55, 3.4], FACE + 0.2);
      banded(e, span(near, far), [3.95, 7.1], FACE + 0.14);
      b.use(TRIM);
      e.block(span(near - 0.05, far + 0.05), [-0.72, 0.4], FACE + 0.42, FACE);
      e.block(span(near - 0.09, far + 0.09), [0.4, 0.55], FACE + 0.48, FACE);

      // Carved drops by the arch.
      const u = at((near + far) / 2);
      scroll(e, u, [5.95, 7.05], 0.2, 0.26, FACE + 0.12);
      scroll(e, u, [2.35, 3.4], 0.18, 0.24, FACE + 0.18);
    }
  }

  // Ledges under the top windows, and what's over the ones below.
  for (const [d, half, out] of [
    [0, 1.42, 0.34],
    [SECOND, 1.36, 0.28],
    [-SECOND, 1.36, 0.28],
    [END, 2.32, 0.5],
    [-END, 2.32, 0.5],
  ]) {
    const u = MIDDLE + d;
    b.use(TRIM);
    e.moulding(around(u, half), [
      [FACE, 3.38],
      [FACE + out * 0.4, 3.42],
      [FACE + out * 0.55, 3.62],
      [FACE + out, 3.72],
      [FACE + out, 3.88],
      [FACE, 3.98],
    ]);
    ornament(e, u, 2.88, 0.34);

    for (const side of both) {
      const near = u + side * 1.26;
      b.use(TRIM);
      e.block(around(near, 0.12), [0.1, 2.45], FACE + 0.07, FACE, "upright");
      scroll(e, near, [2.45, 3.36], 0.13, 0.22, FACE);
    }

    b.use(TRIM);
    e.block(around(u, 1.1), [2.2, 2.36], FACE + 0.07, FACE);
  }

  // Only this one has a balustrade.
  const right = MIDDLE + END;
  b.use(LINE);
  patch(e, around(right, 1.12), [-0.62, 0.3], FACE + 0.02);
  b.use(TRIM);
  bar(e, around(right, 1.12), [0.22, 0.38], FACE + 0.34, FACE);
  bar(e, around(right, 1.12), [-0.72, -0.52], FACE + 0.34, FACE);

  for (let i = 0; i < 9; i++)
    turned(
      e,
      [right - 1 + i * 0.25, FACE + 0.2],
      [
        [-0.52, 0.05],
        [-0.26, 0.09],
        [0.08, 0.045],
        [0.22, 0.07],
      ],
      [-1, 0, 1]
    );

  // The arches and the flat heads, with their keys.
  for (const d of [-END, 0, END]) {
    const u = MIDDLE + d;
    const hole: Opening = { u: around(u, 1.1), y: [4.02, 6.78], rise: 1.1 };
    b.use(TRIM);
    e.band(
      head(hole)
        .toReversed()
        .map(([p, y]): Span => [p, y]),
      -0.3,
      FACE + 0.14,
      FACE
    );
    b.use(LINE);

    // Joints between its stones.
    for (const turn of [
      0.35,
      0.8,
      1.25,
      Math.PI - 1.25,
      Math.PI - 0.8,
      Math.PI - 0.35,
    ]) {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

      const spot = (radius: number, off: number): Span => [
        u + cos * radius - sin * off,
        5.68 + sin * radius + cos * off,
      ];

      sheet(
        e,
        [
          spot(1.12, -0.02),
          spot(1.12, 0.02),
          spot(1.4, 0.02),
          spot(1.4, -0.02),
        ],
        FACE + 0.146
      );
    }

    b.use(TRIM);

    for (const side of both)
      e.block(
        around(u + side * 1.25, 0.15),
        [4.02, 5.68],
        FACE + 0.12,
        FACE,
        "upright"
      );

    e.shape(
      [
        [u - 0.15, 6.7],
        [u + 0.15, 6.7],
        [u + 0.23, 7.24],
        [u - 0.23, 7.24],
      ],
      FACE + 0.3,
      FACE
    );
  }

  for (const d of [-SECOND, SECOND]) {
    const u = MIDDLE + d;
    b.use(TRIM);
    e.block(around(u, 1.32), [6.45, 6.62], FACE + 0.08, FACE);

    for (const side of both)
      e.block(
        around(u + side * 1.2, 0.12),
        [4.02, 6.45],
        FACE + 0.08,
        FACE,
        "upright"
      );

    e.block(around(u, 0.2), [6.5, 6.98], FACE + 0.2, FACE);
  }
}

/** The cornice at the top, the round gables and the pointed one. */
function crown(e: Elevation) {
  const { b } = e;
  const [low, high] = [7.02, 8];

  for (const side of both) {
    const span = (near: number, far: number): Span => {
      const [p, q] = [near, far].map((d) => MIDDLE + side * d);

      return p < q ? [p, q] : [q, p];
    };

    cornice(e, span(1.45, 3.55), [low - 0.38, high], FACE + 0.42, 0.5);
    cornice(e, span(3.55, 6.3), [low, high], FACE, 0.5);
    cornice(e, span(6.3, MIDDLE), [low, high], FACE + 0.22, 0.55);
    b.use(WHITE);
    e.block(span(3.3, 6.4), [high, 8.52], FACE - 0.02, -0.1);

    // The round gable at this end.
    const u = MIDDLE + side * 8.55;
    const [half, rise] = [2.12, 1.05];
    const radius = (half ** 2 + rise ** 2) / (2 * rise);
    const reach = Math.asin(half / radius);

    const arc = Array.from({ length: 11 }, (_, i): Span => {
      const turn = -reach + (2 * reach * i) / 10;

      return [
        u + Math.sin(turn) * radius,
        high + rise - radius + Math.cos(turn) * radius,
      ];
    });

    b.use(WHITE);
    sheet(e, arc, FACE + 0.3);
    e.face(
      arc.map(([p, y]) => [p, y, -0.12] as const),
      [0, 0, -1]
    );
    b.use(TRIM);
    e.band(arc, 0.14, FACE + 0.55, -0.1);
    e.band(
      arc.map(([p, y]): Span => [p, y + 0.14]),
      0.16,
      FACE + 0.78,
      -0.12
    );

    // Blocks under it, and a key with a scroll at the top.
    for (const [p, y] of arc.slice(1, -1))
      e.block(around(p, 0.09), [y - 0.17, y], FACE + 0.46, FACE + 0.3, "hung");

    e.shape(
      [
        [u - 0.2, high + rise - 0.3],
        [u + 0.2, high + rise - 0.3],
        [u + 0.29, high + rise + 0.42],
        [u - 0.29, high + rise + 0.42],
      ],
      FACE + 0.88,
      0
    );
    b.use(WHITE);

    for (const way of both)
      e.block(
        around(u + way * 2.28, 0.28),
        [high, high + 0.55],
        FACE + 0.2,
        -0.12
      );
  }

  // A plain block stands behind the pointed gable, with a pole on it.
  const field: Span = [MIDDLE - 3.45, MIDDLE + 3.45];
  pediment(e, field, [high, 9.42], {
    v: FACE + 0.25,
    back: -0.1,
    out: 0.62,
    thick: 0.34,
    tone: TRIM,
    field: WHITE,
    dentils: 0.36,
  });
  b.use(WHITE);
  e.face(
    [
      [field[0], high, -0.1],
      [field[1], high, -0.1],
      [MIDDLE, 9.3, -0.1],
    ],
    [0, 0, -1]
  );
  e.block(around(MIDDLE, 2.25), [high, 9.5], -0.2, -1.2);

  // The block's back, over the roof.
  e.face(
    [
      [MIDDLE - 2.25, high, -1.2],
      [MIDDLE + 2.25, high, -1.2],
      [MIDDLE + 2.25, 9.5, -1.2],
      [MIDDLE - 2.25, 9.5, -1.2],
    ],
    [0, 0, -1]
  );
  b.use(TRIM);
  e.block(around(MIDDLE, 2.38), [9.5, 9.66], -0.1, -1.3);
  b.sides = 5;
  b.use(0x8a8a8a);
  b.cylinder(e.at([MIDDLE, 9.6, -0.7]), e.at([MIDDLE, 13.4, -0.7]), 0.04);
  b.sides = 8;
}

/** The shops, black all round, under a verandah of glass on steel. */
function shops(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const top = -9.05;

  const holes: Opening[] = [
    { u: [1.1, 6.9], y: [-13.2, top - 0.7] },
    { u: [7.6, 14.1], y: [-13.5, top - 1.05] },
    { u: [14.8, 20.6], y: [-13.2, top - 0.7] },
  ];

  b.use(SHOP);
  e.skin([0, LONG], [STREET, -7.7], FACE, holes);

  for (const [i, hole] of holes.entries()) {
    e.glaze(glass, hole, {
      v: 0.16,
      across: i === 1 ? 4 : 3,
      lit: 1,
      glow: 0xa8,
      seed: 3 + i,
      look: PANES,
      behind: 0x4a,
    });

    // Rails of clothes and a table or two, against the light.
    b.use(0x6a6a6a, 0x3a3a3a);

    for (let k = 0; k < 5; k++) {
      const [l, r] = hole.u;
      const u = l + 0.5 + ((r - l - 1) * k) / 4;

      if (i === 1 && k === 2) continue;

      patch(e, around(u, 0.13), [hole.y[0] + 0.35, hole.y[0] + 1.35], 0.125);
      patch(e, around(u, 0.2), [hole.y[0] + 0.85, hole.y[0] + 1.3], 0.13);
      e.disc(u, hole.y[0] + 1.52, 0.1, 0.13, { sides: 6 });
    }
  }

  // The way in is through the middle.
  b.use(0x505050, 0x1c1c1c);

  for (const u of [9.7, 11.98])
    patch(e, around(u, 0.05), [-13.5, top - 1.05], 0.2);

  patch(e, [9.7, 11.98], around(-11.2, 0.05), 0.2);
  b.use(0xb0b0b0, 0xe0e0e0);
  e.letters("GLASSONS", [MIDDLE, top - 0.86, FACE + 0.02], 0.62, {
    depth: 0.05,
    weight: 0.13,
  });

  // The verandah: panes between ribs, a beam along the edge, no posts.
  const [near, far, out] = [-8.05, -8.4, 3.3];

  for (const [y, tone, way] of [
    [0.03, 0x707070, 1],
    [-0.03, 0x868686, -1],
  ]) {
    b.use(tone);
    e.face(
      [
        [0.05, near + y, 0.3],
        [LONG - 0.05, near + y, 0.3],
        [LONG - 0.05, far + y, out],
        [0.05, far + y, out],
      ],
      [0, way, 0]
    );
  }

  b.use(0x4a4a4a);
  e.block([0.05, LONG - 0.05], [far - 0.16, far + 0.1], out + 0.08, out - 0.05);
  const n = 14;

  for (let i = 0; i <= n; i++) {
    const u = 0.1 + ((LONG - 0.2) * i) / n;

    for (const side of both)
      e.face(
        [
          [u + side * 0.035, near - 0.22, 0.3],
          [u + side * 0.035, near + 0.05, 0.3],
          [u + side * 0.035, far + 0.05, out],
          [u + side * 0.035, far - 0.12, out],
        ],
        [side, 0, 0]
      );

    for (const [low, way] of [
      [0.05, 1],
      [-0.2, -1],
    ])
      e.face(
        [
          [u - 0.035, near + low, 0.3],
          [u + 0.035, near + low, 0.3],
          [u + 0.035, far + low * 0.7, out],
          [u - 0.035, far + low * 0.7, out],
        ],
        [0, way, 0]
      );
  }

  // Raised letters on the ledge over it.
  b.use(0x585858);
  e.letters("HALLENSTEINS", [MIDDLE, -7, 0.78], 0.58, {
    depth: 0.06,
    weight: 0.15,
  });

  // A sign hung at each end, under the glass.
  for (const [u, name] of [
    [0.6, "HALLENSTEINS"],
    [LONG - 0.6, "GLASSONS"],
  ] as const) {
    b.use(0x3a3a3a);

    for (const face of hanging(e, u, [0.7, 2.7], [-9.35, -8.75], 0.07)) {
      b.use(0xb4b4b4, 0xc0c0c0);
      face.letters(name, [1, -9.17, 0.01], name === "GLASSONS" ? 0.26 : 0.21, {
        flat: true,
        depth: 0,
        weight: 0.15,
      });
      b.use(0x3a3a3a);
    }
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const e = new Elevation(b, [27.01, 6.67], [20.99, -14.18]);

  windows(e, glass);
  first(e);
  upper(e);
  crown(e);
  shops(e, glass);

  // The ends of the new face, over the neighbours' roofs.
  b.use(WHITE);

  for (const [u, side] of [
    [0, -1],
    [LONG, 1],
  ])
    e.face(
      [
        [u, STREET, 0],
        [u, STREET, FACE],
        [u, 8.02, FACE],
        [u, 8.02, 0],
      ],
      [side, 0, 0]
    );

  // The bare side to the south, with a window on each of two floors.
  const side = new Elevation(b, [1.07, 14.16], [27.01, 6.67]);
  b.use(WHITE);
  patch(side, [0, side.length], [STREET, 8.5], 0.03);

  for (const y of [1.4, 5.5]) {
    side.glaze(
      glass,
      { u: [17.3, 19.1], y: [y, y + 1.6] },
      { v: 0.09, across: 2, look: PANES }
    );
    b.use(TRIM);
    side.block([17.2, 19.2], [y - 0.12, y], 0.12);
  }

  return { solid: b.build(), glass: glass.build() };
}

export const whitcoulls: Civic = {
  id: "whitcoulls",
  name: "Whitcoulls Building",
  osm: 927162998,
  site: [1748653.1, 5428080.5, 14.1],
  // The block's own slab for a verandah.
  gone: [
    {
      outline: [
        [27.1, 6.9],
        [29.9, 6.1],
        [23.9, -15.2],
        [20.9, -14.4],
      ],
      high: -7.3,
    },
  ],
  create,
};
