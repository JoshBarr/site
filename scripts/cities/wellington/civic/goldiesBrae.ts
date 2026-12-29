import { BufferAttribute, BufferGeometry } from "three/webgpu";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { panelled, roof } from "./sextonsCottage";
import { board, type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Goldie's Brae, the Banana House, on Grant Road: built of concrete in 1876
// for Dr Alexander Johnston, one room deep and bent round its lawn, with a
// glazed gallery all along the inside of the bend to get from room to room.
//
// All of it is modelled, as the council's block has no glass in it. Its plan
// and its heights are off that block of 2022, where the ridge, the eaves and
// the glass turn out to be arcs round one centre. The gallery, its porch and
// the two round bays are off Geoff Stahl's photo on Heritage New Zealand's
// list (2015), Cle0patra's on Wikimedia Commons (2007) and Ray White's when it
// was for sale. The roof's as it is in the council's aerial photo of 2025, in
// new slates with no skylight.
//
// Guessed: the outside of the bend, blank, as it's hard against the bank, the
// end by the drive, and what the annexe looks like from the lane.

const SLATE = 0x5a5a5a;
const LAP = 0x4c4c4c;
const LEAD = 0xa4a4a4;
const CONCRETE = 0x8c8c8c;
const BAND = 0x7a7a7a;
const CHIMNEY = 0x7c7c7c;
const PAINT = 0xc8c8c8;
const GUTTER = 0x6c6c6c;
const CREAM = 0xb4b4b4;
const TILES = 0x6e6e6e;
const WOOD = 0x949494;
const IRON = 0x707070;

const SLATES = {
  paint: SLATE,
  line: LAP,
  courses: 0.3,
  under: 0xa0a0a0,
  thick: 0.08,
};

/** What it all goes round, on the lawn. */
const CENTRE: Place = [10.6, -0.3];

const RIDGE = { out: 17.53, y: 6.5 };
const INNER = { out: 14.15, y: 4.25 };
const OUTER = { out: 20.75, y: 4.28 };

/** Its walls: against the bank, and along the back of the gallery. */
const BANK = 20.35;
const HALL = 14.5;

/** The gallery's two parts, degrees round to the south, and its porch. */
const NORTH = { from: -64, to: 13.2, out: 12.55, panes: 30, lights: 15 };
const SOUTH = { from: 20.1, to: 51.6, out: 11.62, panes: 10, lights: 5 };

const LOW = -1.2;
const SILL = 0.82;
const HEAD = 2.68;

/** How the glass meets the wall under the eaves. */
const TOP = 3.96;

/** A place `out` m from the centre, `turn` degrees round it to the south. */
const spot = (turn: number, out: number): Place => {
  const angle = (turn * Math.PI) / 180;

  return [CENTRE[0] - Math.cos(angle) * out, CENTRE[1] + Math.sin(angle) * out];
};

const at = (turn: number, out: number, y: number): Vec => {
  const [x, z] = spot(turn, out);

  return [x, y, z];
};

const steps = (from: number, to: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** Each of a line's pairs of neighbours. */
const pairs = <T>(line: readonly T[]) =>
  line.slice(1).map((q, i): [T, T] => [line[i], q]);

/** Panes that can lie at a slope, which PaneBuilder's can't. */
class Sheets {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly look: number[] = [];

  add([p, q, r, s]: [Vec, Vec, Vec, Vec], { tone, day, night, mesh }: Look) {
    const [u, v] = [q, s].map((c) => c.map((k, i) => k - p[i]));

    const cross = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];

    const size = Math.hypot(...cross);

    for (const corner of [p, q, r, p, r, s]) {
      this.position.push(...corner);
      this.normal.push(...cross.map((k) => k / size));
      this.look.push(tone, day, night, mesh);
    }
  }

  /** With another's panes after them. */
  with(other: BufferGeometry) {
    const all = new BufferGeometry();
    const corners = this.position.length / 3;

    // Halfway over one wide pane, clear of the frames the shader draws.
    const pane = Array.from({ length: corners }, () => [0.5, 0.5, 9, 0]).flat();

    for (const [name, own, size] of [
      ["position", this.position, 3],
      ["normal", this.normal, 3],
      ["pane", pane, 4],
      ["look", this.look, 4],
    ] as const)
      all.setAttribute(
        name,
        new BufferAttribute(
          Float32Array.from([...own, ...other.getAttribute(name).array]),
          size
        )
      );

    return all;
  }
}

const OVERHEAD: Look = { tone: 0.32, day: 0.46, night: 0.16, mesh: 0 };
const CLEAR: Look = { tone: 0.04, day: 0.4, night: 0.1, mesh: 0 };

/** A round bar from place to place: a hip's lead, or a glazing bar. */
function rod(b: ModelBuilder, p: Vec, q: Vec, radius: number, sides = 6) {
  b.sides = sides;
  b.cylinder(p, q, radius);
}

/** Where the roof comes to a point, and its corners. */
const END = at(-76.4, RIDGE.out, RIDGE.y);
const FORK: Vec = [7.2, 6.4, -15.3];
const VALLEY: Vec = [5.45, INNER.y, -11.15];
const EAST: Vec = [11.65, OUTER.y, -13.35];
const FAR: Vec = [8.5, OUTER.y, -21.45];

const TURN = at(44, RIDGE.out, RIDGE.y);
const NOOK = at(52.6, 14.55, INNER.y);
const LANE: Vec = [-1.85, OUTER.y, 16.5];

/** A round bay under a cone of slates. */
interface Bay {
  middle: Place;
  top: number;
  /** Where its eaves come out of the house's and go back, clockwise from north. */
  eaves: Span;
  /** Its windows' middles, the same way round. */
  windows: number[];
}

const BAYS: [Bay, Bay] = [
  {
    middle: [8.3, -12.7],
    top: 6,
    eaves: [230, 92],
    windows: [212, 177, 142, 107],
  },
  {
    middle: [-0.2, 13.5],
    top: 6,
    eaves: [198, 52],
    windows: [180, 145, 110, 75],
  },
];

const round = (
  { middle: [x, z] }: Bay,
  bearing: number,
  out: number
): Place => {
  const angle = (bearing * Math.PI) / 180;

  return [x + Math.sin(angle) * out, z - Math.cos(angle) * out];
};

function roofs(b: ModelBuilder) {
  const lift = ([x, z]: Place, y: number): Vec => [x, y, z];
  const turns = steps(-64, 44, 36);

  for (const [p, q] of pairs(turns)) {
    const ridge = [at(q, RIDGE.out, RIDGE.y), at(p, RIDGE.out, RIDGE.y)];
    roof(
      b,
      [at(p, INNER.out, INNER.y), at(q, INNER.out, INNER.y), ...ridge],
      SLATES
    );
    roof(
      b,
      [at(p, OUTER.out, OUTER.y), at(q, OUTER.out, OUTER.y), ...ridge],
      SLATES
    );
  }

  // The bank's side on round to its two corners.
  const north = steps(0, 1, 4);

  for (const [p, q] of pairs(north)) {
    const edge = (t: number) =>
      at(-64 - 20.4 * t, OUTER.out + 0.62 * t * t, OUTER.y);

    const ridge = (t: number) => at(-64 - 12.4 * t, RIDGE.out, RIDGE.y);
    roof(b, [edge(p), edge(q), ridge(q), ridge(p)], SLATES);
  }

  const eaves = [44, 47, 50].map((turn) => at(turn, OUTER.out, OUTER.y));

  for (const [p, q] of pairs([...eaves, LANE])) roof(b, [p, q, TURN], SLATES);

  // The lawn's side of it, up to the bays.
  const start = at(-64, INNER.out, INNER.y);
  const corner = at(-64, RIDGE.out, RIDGE.y);
  roof(b, [start, VALLEY, FORK], SLATES);
  roof(b, [start, FORK, END], SLATES);
  roof(b, [start, END, corner], SLATES);
  roof(b, [EAST, FAR, END, FORK], SLATES);

  for (const [p, q] of pairs([44, 48, 52]))
    roof(
      b,
      [
        at(p, INNER.out, INNER.y),
        q === 52 ? NOOK : at(q, INNER.out, INNER.y),
        TURN,
      ],
      SLATES
    );

  // Each bay's cone, with a slope either side of it up to the ridge.
  for (const [bay, [first, last, back]] of [
    [BAYS[0], [VALLEY, EAST, FORK]],
    [BAYS[1], [LANE, NOOK, TURN]],
  ] as const) {
    const peak = lift(bay.middle, bay.top);

    const rim = steps(...bay.eaves, 14).map((bearing) =>
      lift(round(bay, bearing, 2.68), OUTER.y)
    );

    for (const [p, q] of pairs([first, ...rim, last]))
      roof(b, [p, q, peak], SLATES);

    roof(b, [first, peak, back], SLATES);
    roof(b, [last, peak, back], SLATES);

    for (const [p, q] of pairs([first, ...rim, last])) fascia(b, p, q);

    b.use(LEAD);

    for (const end of [peak, first, last]) rod(b, back, end, 0.12);
  }

  b.use(LEAD);

  for (const [p, q] of pairs(steps(-76.4, 44, 40)))
    rod(b, at(p, RIDGE.out, RIDGE.y), at(q, RIDGE.out, RIDGE.y), 0.11);

  rod(b, END, FORK, 0.12);
  rod(b, END, FAR, 0.09);

  for (const [p, q] of pairs(steps(-64, 52, 40)))
    fascia(b, at(p, INNER.out, INNER.y), at(q, INNER.out, INNER.y));

  for (const [p, q] of pairs(steps(-84, 50, 36)))
    fascia(b, at(p, OUTER.out, OUTER.y), at(q, OUTER.out, OUTER.y));
}

/** The white board under the eaves, and the gutter on it. */
function fascia(b: ModelBuilder, p: Vec, q: Vec) {
  if (Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.05) return;

  const [start, end]: Place[] = [
    [p[0], p[2]],
    [q[0], q[2]],
  ];

  b.use(PAINT);
  board(b, start, end, [p[1] - 0.3, p[1] - 0.09], 0.09);
  b.use(GUTTER);
  board(b, start, end, [p[1] - 0.09, p[1] + 0.02], 0.16);
}

/** The concrete outside, and the wall the gallery runs along. */
function walls(b: ModelBuilder) {
  b.use(CONCRETE);

  const bank: Place[] = [
    [11.2, -13.25],
    [8.15, -21.1],
    ...steps(-81, 50, 34).map((turn) => spot(turn, BANK)),
    [-2.1, 16.1],
  ];

  // Thick, so that no light gets through where it meets the roof.
  for (const [p, q] of pairs(bank)) board(b, p, q, [LOW, OUTER.y - 0.05], 0.3);

  // The short pieces between the round bays and what's beside them.
  for (const [p, q] of [
    [round(BAYS[0], 92, 2.24), [11.2, -13.2]],
    [round(BAYS[0], 230, 2.24), [5.16, -11.5]],
    [round(BAYS[1], 52, 2.24), spot(52.3, 14.4)],
    [round(BAYS[1], 198, 2.24), [-2.1, 16.05]],
  ] satisfies [Place, Place][])
    board(b, p, q, [LOW, OUTER.y - 0.05], 0.18);

  const middles: Place[] = steps(-64, 52, 40).map((turn) => spot(turn, HALL));
  b.use(CREAM, 0x343434);

  for (const [p, q] of pairs(middles)) board(b, p, q, [0, 4.12], 0.08);

  // The rooms' doors on to it, with lights over them.
  for (const turn of steps(-58, 47, 15)) {
    const e = new Elevation(b, spot(turn + 2.4, HALL), spot(turn - 2.4, HALL));
    const [l, r] = [0.12, e.length - 0.12];
    b.use(WOOD, 0x202020);
    strip(e, [l, r], [0.32, 2.5], 0.09);
    b.use(0x646464, 0x5c5c5c);

    for (const [p, q] of [
      [l + 0.1, (l + r) / 2 - 0.06],
      [(l + r) / 2 + 0.06, r - 0.1],
    ])
      strip(e, [p, q], [1.2, 2.4], 0.1);

    strip(e, [l, r], [2.6, 3.1], 0.09);
    b.use(PAINT, 0x282828);
    e.surround({ u: [l, r], y: [0.32, 3.1] }, 0.09, 0.12, 0.04);
    strip(e, [l, r], [2.5, 2.6], 0.11);
  }

  // Its tiled floor.
  b.use(TILES, 0x1c1c1c);

  for (const { from, to, out } of [
    { ...NORTH, to: 16 },
    { ...SOUTH, from: 13.2 },
  ])
    for (const [p, q] of pairs(steps(from, to, 18)))
      b.quad(
        at(p, out, -9),
        at(p, HALL, 0.32),
        at(q, HALL, 0.32),
        at(q, out, 0.32),
        at(p, out, 0.32)
      );
}

/** Three lights with round heads between posts, over the low wall. */
function casement(b: ModelBuilder, sheets: Sheets, e: Elevation, [l, r]: Span) {
  const post = 0.1;
  const bar = 0.045;
  const wide = (r - l - post * 2 - bar * 2) / 3;

  const holes = [0, 1, 2].map((i): Opening => {
    const from = l + post + (wide + bar) * i;

    return {
      u: [from, from + wide],
      y: [SILL + 0.1, HEAD - 0.16],
      rise: wide * 0.42,
    };
  });

  b.use(PAINT);
  e.skin([l, r], [SILL, HEAD], 0, holes, -0.07);
  pane(sheets, e, [l + 0.05, r - 0.05], [SILL + 0.05, HEAD - 0.1], -0.05);

  // The posts between one and the next.
  e.block([l - 0.05, l + 0.05], [SILL, HEAD], 0.05, 0, "upright");
}

const pane = (
  sheets: Sheets,
  e: Elevation,
  [l, r]: Span,
  [foot, head]: Span,
  v: number
) => {
  sheets.add(
    [
      e.at([l, foot, v]),
      e.at([r, foot, v]),
      e.at([r, head, v]),
      e.at([l, head, v]),
    ],
    CLEAR
  );
};

/** The low wall under the glass, with its sill, and the gutter over it. */
function plinth(b: ModelBuilder, e: Elevation, [l, r]: Span) {
  b.use(CONCRETE);
  e.block([l, r], [LOW, SILL - 0.08], 0.02, -0.12, "upright");
  b.use(PAINT);
  e.block([l, r], [SILL - 0.08, SILL], 0.1, -0.12);
  b.use(GUTTER);
  e.block([l, r], [HEAD, HEAD + 0.1], 0.12, -0.04);
}

function gallery(b: ModelBuilder, sheets: Sheets) {
  for (const part of [NORTH, SOUTH]) {
    const { from, to, out, panes, lights } = part;

    // Glass up to the eaves, in white bars, with one across the middle.
    const over = part === SOUTH ? [13.2, to] : [from, to];
    const count = part === SOUTH ? panes + 2 : panes;
    const turns = steps(over[0], over[1], count);
    const foot = HEAD + 0.08;

    for (const [p, q] of pairs(turns))
      sheets.add(
        [
          at(q, out, foot),
          at(p, out, foot),
          at(p, INNER.out + 0.1, TOP),
          at(q, INNER.out + 0.1, TOP),
        ],
        OVERHEAD
      );

    b.use(PAINT);

    for (const turn of turns) {
      const wide = turn === over[1] && part === SOUTH ? 0.06 : 0.028;
      rod(
        b,
        at(turn, out - 0.02, foot + 0.03),
        at(turn, INNER.out + 0.05, TOP + 0.03),
        wide,
        4
      );
    }

    const half = [(out + INNER.out) / 2, (foot + TOP) / 2 + 0.02] as const;

    for (const [p, q] of pairs(turns))
      rod(b, at(p, ...half), at(q, ...half), 0.016, 4);

    // From its south end, as that's on the left from the lawn.
    for (const [i, [p, q]] of pairs(steps(to, from, lights)).entries()) {
      const e = new Elevation(b, spot(p, out), spot(q, out));

      if (part === NORTH && i === lights - 3) {
        frontDoor(b, e);
        continue;
      }

      plinth(b, e, [0, e.length]);
      casement(b, sheets, e, [0, e.length]);
    }
  }
}

/** The door most people use, white, under a hood. */
function frontDoor(b: ModelBuilder, e: Elevation) {
  const wide = e.length;
  b.use(PAINT);
  e.block([0, wide], [2.36, HEAD], 0.02, -0.07);
  panelled(e, [0.12, wide - 0.12], [0.18, 2.3], {
    door: 0xbcbcbc,
    panel: 0xa8a8a8,
    trim: PAINT,
    wide: 0.1,
  });
  b.use(CONCRETE);
  e.block([-0.1, wide + 0.1], [LOW, 0.16], 0.4, -0.1);
  b.use(GUTTER);
  e.block([0, wide], [HEAD, HEAD + 0.1], 0.12, -0.04);
  b.use(0xb8b8b8);
  e.moulding(
    [-0.18, wide + 0.18],
    [
      [0.02, 2.36],
      [0.75, 2.3],
      [0.75, 2.42],
      [0.02, 2.72],
    ]
  );

  // The lamp by it.
  b.use(0x808080, 0xffffff);
  e.block([-0.24, -0.12], [2.05, 2.25], 0.2, 0.08);
}

/** The gallery's south end: more lights, under a white board cut in scallops. */
function southEnd(b: ModelBuilder, sheets: Sheets) {
  const { to, out } = SOUTH;
  const e = new Elevation(b, spot(to + 0.5, HALL - 0.1), spot(to, out));
  const wide = e.length;
  plinth(b, e, [0, wide]);

  for (const [p, q] of pairs(steps(0.08, wide, 3)))
    casement(b, sheets, e, [p, q]);

  const slope = (u: number) => TOP + 0.05 - ((TOP - HEAD - 0.08) * u) / wide;
  b.use(PAINT);
  e.block([0, wide], [HEAD, HEAD + 0.16], 0.06, -0.06);
  e.block([0, 0.16], [SILL, TOP], 0.06, -0.06);
  e.shape(
    [
      [0, slope(0) - 0.28],
      [wide, slope(wide) - 0.2],
      [wide, slope(wide) + 0.04],
      [0, slope(0) + 0.04],
    ],
    0.1,
    -0.02
  );

  const n = 12;

  for (let i = 0; i < n - 2; i++) {
    const u = (wide * (i + 0.5)) / n;
    e.disc(u, slope(u) - 0.28, wide / n / 2, 0.095, { sides: 10 });
  }

  for (let i = 1; i < 8; i++) {
    const u = 0.16 + i * 0.27;

    if (slope(u) - 0.3 > HEAD + 0.16)
      e.block(
        [u - 0.022, u + 0.022],
        [HEAD + 0.16, slope(u) - 0.25],
        0.03,
        -0.03
      );
  }

  sheets.add(
    [
      e.at([0.1, HEAD + 0.1, -0.03]),
      e.at([wide - 0.1, HEAD + 0.1, -0.03]),
      e.at([wide - 0.1, slope(wide) - 0.05, -0.03]),
      e.at([0.1, slope(0) - 0.05, -0.03]),
    ],
    CLEAR
  );
}

/** The way in: a door to the north, and a bay of glass with its own roof. */
function porch(b: ModelBuilder, sheets: Sheets) {
  const line = [
    spot(20.1, 11.62),
    spot(18.2, 10.88),
    spot(15.2, 10.93),
    spot(13.1, 11.5),
    spot(13.2, 12.6),
  ];

  const eaves = HEAD + 0.02;
  const peak = at(16.6, 12, 3.42);

  const middle: Vec = [
    line.reduce((sum, p) => sum + p[0], 0) / 5,
    0,
    line.reduce((sum, p) => sum + p[1], 0) / 5,
  ];

  /** Out over the walls a little. */
  const wider = ([x, z]: Place, y: number, more: number): Vec => {
    const [dx, dz] = [x - middle[0], z - middle[2]];
    const k = 1 + more / Math.hypot(dx, dz);

    return [middle[0] + dx * k, y, middle[2] + dz * k];
  };

  for (const [i, [p, q]] of pairs(line).entries()) {
    const e = new Elevation(b, p, q);
    const wide = e.length;

    if (i === 3) {
      // Half glass, and panels under it.
      const hole: Opening = {
        u: [0.22, wide - 0.22],
        y: [1.15, 2.4],
        rise: 0.12,
      };

      b.use(PAINT);
      e.skin([0, wide], [0.3, eaves], 0, [hole], -0.06);
      e.surround({ u: [0.1, wide - 0.1], y: [0.3, 2.52] }, 0.06, 0.05);
      b.use(0xa4a4a4);

      for (const [l, r] of [
        [0.2, wide / 2 - 0.05],
        [wide / 2 + 0.05, wide - 0.2],
      ])
        strip(e, [l, r], [0.45, 1], 0.015);

      b.use(CONCRETE);
      e.block([-0.05, wide], [LOW, 0.3], 0.06, -0.1);
      e.block([0, wide], [LOW, 0.12], 0.5, 0);
      pane(sheets, e, [0.1, wide - 0.1], [1.1, 2.5], -0.03);
    } else {
      const n = wide > 0.7 ? 2 : 1;
      const each = (wide - 0.1 - 0.06 * (n - 1)) / n;

      const holes = Array.from({ length: n }, (_, k): Opening => {
        const from = 0.05 + (each + 0.06) * k;

        return {
          u: [from + 0.04, from + each - 0.04],
          y: [SILL + 0.14, eaves - 0.2],
          rise: each * 0.4,
        };
      });

      b.use(CONCRETE);
      e.block([-0.03, wide + 0.03], [LOW, SILL - 0.06], 0.07, -0.1);
      b.use(BAND);
      e.block([-0.05, wide + 0.05], [SILL - 0.06, SILL + 0.03], 0.12, -0.1);
      b.use(PAINT);
      e.skin([0, wide], [SILL + 0.03, eaves], 0, holes, -0.06);
      pane(sheets, e, [0.05, wide - 0.05], [SILL + 0.1, eaves - 0.1], -0.03);
    }
  }

  const rim = line.map((p) => wider(p, eaves + 0.06, 0.14));

  for (const [p, q] of pairs(rim)) {
    b.use(GUTTER);
    board(b, [p[0], p[2]], [q[0], q[2]], [eaves - 0.04, eaves + 0.06], 0.1);
    sheets.add([p, q, peak, peak], { ...OVERHEAD, tone: 0.42 });
  }

  b.use(PAINT);

  for (const p of rim) rod(b, p, peak, 0.035, 4);

  rod(b, peak, at(16.6, 12.9, 3.42), 0.045, 4);

  // The gallery's step in from one part to the other, over the door.
  b.polygon(at(30, 12.5, 3), [
    at(13.2, SOUTH.out, HEAD + 0.08),
    at(13.2, NORTH.out, HEAD + 0.08),
    at(13.2, INNER.out, TOP),
  ]);
}

function bays(b: ModelBuilder, sheets: Sheets) {
  const out = 2.33;

  for (const [n, bay] of BAYS.entries()) {
    const [first, last] = bay.eaves;
    const half = 13;

    // Clockwise from above is right to left from outside.
    const stops = [
      first,
      ...bay.windows.flatMap((turn) => [turn + half, turn - half]),
      last,
    ];

    for (const [i, [p, q]] of pairs(stops).entries()) {
      const e = new Elevation(b, round(bay, p, out), round(bay, q, out));
      const wide = e.length;
      const glazed = i % 2 === 1;
      b.use(CONCRETE);

      if (!glazed)
        e.block([0, wide], [LOW, OUTER.y - 0.1], 0, -0.24, "upright");
      else {
        const hole: Opening = { u: [0.02, wide - 0.02], y: [0.98, 3.55] };
        e.skin([0, wide], [LOW, OUTER.y - 0.1], 0, [hole], -0.22);
        window(b, sheets, e, hole);
      }

      b.use(BAND);
      e.block([-0.03, wide + 0.03], [0.82, 0.96], 0.09, -0.02);
      b.use(CONCRETE);
      e.block([-0.03, wide + 0.03], [LOW, 0.3], 0.07, -0.02);

      // A shelf of soffit, out to the gutter.
      b.use(PAINT);
      e.block(
        [-0.12, wide + 0.12],
        [OUTER.y - 0.32, OUTER.y - 0.22],
        0.34,
        -0.05
      );
    }

    room(b, bay, n);
  }
}

/** A tall sash with nothing across it but its rail, set well in. */
function window(
  b: ModelBuilder,
  sheets: Sheets,
  e: Elevation,
  { u: [l, r], y: [sill, top] }: Opening
) {
  const v = -0.08;
  const middle = (sill + top) / 2;
  b.use(PAINT);

  for (const [p, q] of [
    [l, l + 0.09],
    [r - 0.09, r],
  ])
    e.block([p, q], [sill, top], v + 0.03, v - 0.05, "upright");

  for (const [foot, head] of [
    [sill, sill + 0.11],
    [middle - 0.035, middle + 0.035],
    [top - 0.09, top],
  ])
    e.block([l, r], [foot, head], v + 0.03, v - 0.05);

  pane(sheets, e, [l + 0.05, r - 0.05], [sill + 0.05, top - 0.05], v);
}

/** What's seen through a bay's windows: a floor, a ceiling and the wall behind. */
function room(b: ModelBuilder, bay: Bay, n: number) {
  const [first, last] = bay.eaves;
  const rim = steps(first, last, 8).map((turn) => round(bay, turn, 2.1));
  const [p, q] = [rim[0], rim[rim.length - 1]];
  const [x, z] = bay.middle;

  for (const [y, paint, glow, from] of [
    [0.4, 0x585858, 0x282828, -9],
    [3.95, 0xa8a8a8, 0x5c5c5c, 9],
  ]) {
    b.use(paint, glow * 0x010101);
    b.polygon(
      [x, from, z],
      rim.map(([a, c]): Vec => [a, y, c])
    );
  }

  b.use(n ? 0x5c5c5c : 0x8c8c8c, n ? 0x383838 : 0x4c4c4c);
  board(b, p, q, [0.4, 3.95], 0.06);

  // Bookshelves in the south one, as they are.
  if (n) {
    const e = new Elevation(b, p, q);
    b.use(0x808080, 0x585858);

    for (let y = 0.8; y < 3.4; y += 0.36)
      e.block([0.3, e.length - 0.3], [y, y + 0.05], -0.05, -0.3);
  }
}

/** Six tall stacks on the bank's side, each with a stepped cap and a dome. */
function chimneys(b: ModelBuilder) {
  for (const turn of [-45.2, -25.5, -3, 9.3, 22.4, 43.4]) {
    const ring = (along: number, across: number, y: number) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([m, n]): Vec => {
        const [x, z] = spot(turn, 19.95);
        const angle = (turn * Math.PI) / 180;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];

        return [
          x + s * m * along - c * n * across,
          y,
          z + c * m * along + s * n * across,
        ];
      });

    b.use(CHIMNEY);
    b.loft([ring(0.5, 0.36, 2.5), ring(0.5, 0.36, 6.2)], { caps: false });
    b.loft([ring(0.56, 0.42, 6.2), ring(0.56, 0.42, 6.32)]);
    b.loft([
      ring(0.56, 0.42, 6.32),
      ring(0.68, 0.54, 6.5),
      ring(0.68, 0.54, 6.62),
    ]);
    b.loft([ring(0.58, 0.44, 6.62), ring(0.5, 0.36, 6.78)]);
    b.loft([
      ring(0.4, 0.28, 6.78),
      ring(0.38, 0.26, 6.92),
      ring(0.28, 0.18, 7.04),
      ring(0.1, 0.07, 7.1),
    ]);
  }
}

/** The flat-roofed annexe on the lane, and the lean-to on the bank. */
function annexe(b: ModelBuilder) {
  const line: Place[] = [
    [-2.1, 16.15],
    [-4.2, 14.45],
    [-9.15, 17.7],
    [-8.45, 20.2],
  ];

  b.use(CREAM);

  for (const [p, q] of pairs([...line, line[0]]))
    board(b, p, q, [LOW, 2.8], 0.12);

  roof(
    b,
    [
      [-1.95, 3.45, 16.3],
      [-4.2, 2.85, 14.2],
      [-9.45, 2.85, 17.6],
      [-8.6, 3.45, 20.45],
    ],
    { paint: IRON, line: 0x606060, ribs: 0.4, under: PAINT, thick: 0.18 }
  );

  const lane = new Elevation(b, line[3], line[0]);
  b.use(CREAM);
  lane.block([0, lane.length], [2.7, 3.36], 0.05, -0.05);
  b.use(0xa8a8a8);
  lane.block([1.2, 3.6], [-0.4, 2.1], 0.08, 0);
  b.use(0x8c8c8c);

  for (let y = 0; y < 2; y += 0.42)
    strip(lane, [1.2, 3.6], [y, y + 0.03], 0.085);

  const yard: Place[] = [
    [-8.6, 6.5],
    [-9.35, 5.1],
    [-8.8, 10.1],
    [-7.3, 10.2],
  ];

  b.use(CREAM);

  for (const [p, q] of pairs(yard)) board(b, p, q, [LOW, 2.45], 0.1);

  roof(
    b,
    [
      [-9.5, 2.5, 5],
      [-8.9, 2.5, 10.3],
      [-7.2, 3.1, 10.3],
      [-8.6, 3.1, 5],
    ],
    { paint: IRON, line: 0x606060, ribs: 0.3 }
  );

  // Its two ends, up under the slope.
  b.use(CREAM);

  for (const [[x, z], [x2, z2]] of [
    [yard[2], yard[3]],
    [yard[1], [-8.6, 5.05]],
  ])
    b.polygon(
      [-8.4, 2.5, 7.6],
      [
        [x, 2.4, z],
        [x2, 2.4, z2],
        [x2, 3.04, z2],
      ]
    );
}

function create() {
  const b = new ModelBuilder();
  const sheets = new Sheets();

  roofs(b);
  walls(b);
  gallery(b, sheets);
  southEnd(b, sheets);
  porch(b, sheets);
  bays(b, sheets);
  chimneys(b);
  annexe(b);

  return { solid: b.build(), glass: sheets.with(new PaneBuilder().build()) };
}

export const goldiesBrae: Civic = {
  id: "goldiesBrae",
  name: "Goldie's Brae",
  osm: 899104491,
  site: [1749106.9, 5430053.1, 45.6],
  instead: "building",
  create,
};
