import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign, widthOf } from "./letters";
import { block, FlatLetters, panel, pierced, Side, type Span } from "./sides";
import type { Civic } from "./types";

// BATS Theatre, in the Oddfellows' hall on Kent Terrace. The council's block
// has the building's shape but its front is blank: so here is all of that
// front, off Kiwichris's photo of it from across the road on Wikimedia
// Commons (2018), with what hangs under the canopy off L Maule's (2022).
//
// Heights are off the photo between the pavement and the block's top.
//
// Guessed: that the side wall is painted as the front is, how far out the
// canopy comes, and which windows are lit after dark, as I found no photo of
// it then. The bulbs of the sign and the canopy are lit in the first photo.

const PAINT = 0xb4b4b4;
const TRIM = 0xc8c8c8;
const PINK = 0xa8a8a8;
const CUT = 0x808080;
const DARK = 0x3a3a3a;
const TILE = 0x4e4e4e;
const TIMBER = 0x767676;
const STEEL = 0x5a5a5a;
const LAMP_OFF = 0x808080;

const GROUND = -1.6;
const CANOPY: Span = [2.5, 3.1];
const SOFFIT = 2.5;
const REACH = 2.65;

/** How far the painted wall stands out, so that the windows sit back in it. */
const SKIN = 0.2;

const front = new Side([-12.2, -10.9], [-16.3, -1.7]);
const flank = new Side([-0.5, -5.72], [-12.2, -10.9]);
const MIDDLE = front.length / 2;

const BAYS = [MIDDLE - 2.9, MIDDLE, MIDDLE + 2.9];
const PIERS = [MIDDLE - 1.45, MIDDLE + 1.45];
const UPPER: Span = [7.78, 9.4];
const LOWER: Span = [4.08, 6.1];
const PANE = 0.75;

/** A small box about a middle, half as big as that each way. */
function cube(b: ModelBuilder, [x, y, z]: Vec, [w, h, d]: Vec) {
  b.box([x - w, y - h, z - d], [x + w, y + h, z + d]);
}

/** The sides of an opening, from the front of the wall back to the glass. */
function reveal(
  b: ModelBuilder,
  side: Side,
  [l, r]: Span,
  [low, high]: Span,
  [back, off]: Span
) {
  const middle = side.at((l + r) / 2, 0, (low + high) / 2);

  for (const u of [l, r])
    b.quad(
      middle,
      side.at(u, back, low),
      side.at(u, off, low),
      side.at(u, off, high),
      side.at(u, back, high)
    );

  for (const y of [low, high])
    b.quad(
      middle,
      side.at(l, back, y),
      side.at(r, back, y),
      side.at(r, off, y),
      side.at(l, off, y)
    );
}

/** A steel window, three panes across and three up, the middle ones wide. */
function windowIn(b: ModelBuilder, u: number, up: Span, glow: number) {
  const across: Span = [u - PANE, u + PANE];
  const [low, high] = up;
  b.use(0x4a4a4a, glow);
  panel(b, front, across, up, 0.05);

  // The blind half down, paler than the room.
  b.use(0x8a8a8a, glow && glow + 0x202020);
  panel(b, front, across, [high - (high - low) * 0.36, high], 0.055);

  b.use(STEEL);

  for (const x of [
    -PANE + 0.03,
    -PANE + 0.31,
    PANE - 0.31,
    PANE - 0.03,
  ] as const)
    panel(b, front, [u + x - 0.025, u + x + 0.025], up, 0.07);

  for (const t of [0.015, 0.3, 0.68, 0.985]) {
    const y = low + (high - low) * t;
    panel(b, front, across, [y - 0.025, y + 0.025], 0.07);
  }

  b.use(TRIM);
  reveal(b, front, across, up, [0.05, SKIN]);
}

/** A frame round an opening, standing out from the wall. */
function surround(b: ModelBuilder, u: number, [low, high]: Span, wide: number) {
  const [l, r]: Span = [u - PANE, u + PANE];

  for (const [across, up] of [
    [
      [l - wide, l],
      [low - wide, high + wide],
    ],
    [
      [r, r + wide],
      [low - wide, high + wide],
    ],
    [
      [l, r],
      [high, high + wide],
    ],
    [
      [l, r],
      [low - wide, low],
    ],
  ] as const)
    block(b, front, across, up, SKIN + 0.07, {
      top: true,
      foot: true,
      back: SKIN,
    });
}

/** The band of square spirals under the upper windows. */
function key(b: ModelBuilder, [l, r]: Span, [low, high]: Span) {
  b.use(TRIM);
  block(b, front, [l, r], [low, high], SKIN + 0.05, { top: true, back: SKIN });
  b.use(CUT);
  const count = Math.round((r - l) / 0.3);
  const wide = (r - l) / count;
  const [foot, head] = [low + 0.05, high - 0.05];
  const thin = 0.03;
  const off = SKIN + 0.06;

  for (let i = 0; i < count; i++) {
    const u = l + wide * i + 0.03;
    panel(b, front, [u, u + thin], [foot, head], off);
    panel(b, front, [u, u + wide * 0.7], [head - thin, head], off);
    const turn = u + wide * 0.7;
    panel(b, front, [turn - thin, turn], [foot + 0.06, head], off);
    panel(b, front, [u + 0.09, turn], [foot + 0.06, foot + 0.09], off);
  }
}

/** The wall upstairs, its windows and what's between them. */
function upstairs(b: ModelBuilder) {
  b.use(PAINT, 0x0c0c0c);

  const open = (up: Span) =>
    BAYS.map((u): [Span, Span] => [[u - PANE, u + PANE], up]);

  pierced(b, front, [CANOPY[0], 7.2], open(LOWER), SKIN);
  pierced(b, front, [7.2, 11.6], open(UPPER), SKIN);

  // The skin's own end, where it stands out past the side wall.
  b.quad(
    front.at(3, 0, 5),
    front.at(-0.04, -0.3, CANOPY[0]),
    front.at(-0.04, SKIN, CANOPY[0]),
    front.at(-0.04, SKIN, 11.6),
    front.at(-0.04, -0.3, 11.6)
  );

  for (const [i, u] of BAYS.entries()) {
    windowIn(b, u, LOWER, i === 1 ? 0x141414 : 0x868686);
    windowIn(b, u, UPPER, i === 2 ? 0x141414 : 0x6c6c6c);
    b.use(TRIM);
    surround(b, u, LOWER, 0.17);
    surround(b, u, UPPER, 0.08);

    // A hood over the lower ones, on a plain board.
    block(b, front, [u - 0.92, u + 0.92], [6.27, 6.5], SKIN + 0.06, {
      back: SKIN,
    });
    block(b, front, [u - 1.04, u + 1.04], [6.5, 6.6], SKIN + 0.2, {
      foot: true,
      back: SKIN,
    });
    block(b, front, [u - 1.1, u + 1.1], [6.6, 6.74], SKIN + 0.28, {
      top: true,
      foot: true,
      back: SKIN,
    });

    // The band of wall between the two, in its own colour.
    b.use(PINK);
    panel(b, front, [u - 1.1, u + 1.1], [6.76, 7.44], SKIN + 0.01);
    key(b, [u - 1.1, u + 1.1], [7.44, 7.7]);
    b.use(0x949494);
    const word = ["LOYAL", "BRITANNIA", "LODGE"][i];
    letters(b, word, u, 6.98, 0.22, SKIN + 0.015);
  }
}

/** Words along the front, about a middle. */
function letters(
  b: ModelBuilder,
  text: string,
  middle: number,
  y: number,
  size: number,
  off: number,
  weight = 0.17
) {
  const start = middle - (widthOf(text) * size) / 2;
  sign(b, text, front.at(start, off, y), front.way, {
    size,
    depth: 0.015,
    weight,
  });
}

/** The two fluted piers with leaves at their heads, and two plain ones. */
function piers(b: ModelBuilder) {
  const end = front.length;

  for (const u of PIERS) {
    b.use(TRIM);
    block(b, front, [u - 0.34, u + 0.34], [4.34, 9.05], SKIN + 0.12);
    block(b, front, [u - 0.4, u + 0.4], [4.2, 4.36], SKIN + 0.17, {
      top: true,
    });
    block(b, front, [u - 0.46, u + 0.46], [4.04, 4.2], SKIN + 0.2, {
      top: true,
      foot: true,
    });
    b.use(CUT);

    for (let i = 0; i < 7; i++) {
      const x = u - 0.27 + i * 0.09;
      panel(b, front, [x - 0.017, x + 0.017], [4.44, 8.95], SKIN + 0.13);
    }

    capital(b, u);
  }

  b.use(TRIM);

  for (const [l, r] of [
    [0.08, 0.88],
    [end - 0.88, end - 0.02],
  ] as const) {
    block(b, front, [l, r], [4.34, 9.6], SKIN + 0.08);
    block(b, front, [l - 0.06, r + 0.02], [4.04, 4.34], SKIN + 0.16, {
      top: true,
      foot: true,
    });
    block(b, front, [l - 0.04, r + 0.03], [9.6, 9.84], SKIN + 0.18, {
      foot: true,
    });
  }
}

/** Leaves curling out to a square top. */
function capital(b: ModelBuilder, u: number) {
  b.use(TRIM);
  block(b, front, [u - 0.5, u + 0.5], [9.72, 9.84], SKIN + 0.28, {
    foot: true,
  });
  block(b, front, [u - 0.36, u + 0.36], [9.05, 9.72], SKIN + 0.14);

  for (const [x, low, high, wide, off] of [
    [-0.24, 9.05, 9.36, 0.13, 0.24],
    [0, 9.05, 9.4, 0.13, 0.26],
    [0.24, 9.05, 9.36, 0.13, 0.24],
    [-0.4, 9.42, 9.7, 0.12, 0.27],
    [0.4, 9.42, 9.7, 0.12, 0.27],
    [0, 9.48, 9.78, 0.1, 0.29],
  ]) {
    // Each a leaf that leans out as it goes up.
    const at = SKIN + 0.13;
    const tip = SKIN + off;
    b.quad(
      front.at(u + x, 0, low),
      front.at(u + x - wide * 0.6, at, low),
      front.at(u + x + wide * 0.6, at, low),
      front.at(u + x + wide, tip, high),
      front.at(u + x - wide, tip, high)
    );
    b.use(CUT);
    b.triangle(
      front.at(u + x, 0, low),
      front.at(u + x - 0.02, at + 0.012, low + 0.03),
      front.at(u + x + 0.02, at + 0.012, low + 0.03),
      front.at(u + x, tip + 0.012, high - 0.05)
    );
    b.use(TRIM);
  }
}

/** The lodge's name and the cornice over it, up to the top of the wall. */
function crown(b: ModelBuilder) {
  const [l, r]: Span = [-0.06, front.length + 0.02];

  const ledge = (up: Span, out: number) =>
    block(b, front, [l - out + 0.3, r], up, out, {
      top: true,
      foot: true,
      back: -0.1,
    });

  b.use(TRIM);
  ledge([9.84, 10.05], SKIN + 0.12);
  ledge([10.05, 10.28], SKIN + 0.18);
  ledge([10.96, 11.06], SKIN + 0.3);
  ledge([11.06, 11.26], SKIN + 0.46);
  ledge([11.26, 11.54], SKIN + 0.6);

  for (let u = l + 0.08; u < r - 0.1; u += 0.19)
    block(b, front, [u, u + 0.11], [10.8, 10.96], SKIN + 0.18);

  b.use(0x8e8e8e);
  letters(
    b,
    "MANCHESTER UNITY ODDFELLOWS",
    MIDDLE,
    10.38,
    0.37,
    SKIN + 0.01,
    0.1
  );

  for (const u of [0.45, front.length - 0.45]) wreath(b, u, 10.52);

  b.use(PAINT);
  block(b, front, [l, r], [11.5, 11.9], SKIN, { top: true, back: -0.35 });
  block(b, front, [2, front.length - 2], [11.88, 12.06], SKIN, {
    top: true,
    back: -0.35,
  });
}

function wreath(b: ModelBuilder, u: number, y: number) {
  const sides = 10;

  const at = (i: number, radius: number): Vec => {
    const turn = (i / sides) * 2 * Math.PI;

    return front.at(
      u + Math.cos(turn) * radius,
      SKIN + 0.02,
      y + Math.sin(turn) * radius
    );
  };

  for (let i = 0; i < sides; i++)
    b.quad(
      front.at(u, -5, y),
      at(i, 0.11),
      at(i + 1, 0.11),
      at(i + 1, 0.16),
      at(i, 0.16)
    );

  panel(b, front, [u - 0.17, u + 0.17], [y + 0.17, y + 0.21], SKIN + 0.02);
}

/** Bulbs all round the canopy's edge, and the name stood on it. */
function canopy(b: ModelBuilder) {
  const [l, r]: Span = [-0.1, front.length + 0.05];
  b.use(PAINT);
  block(b, front, [l, r], CANOPY, REACH, { top: true });
  b.use(TRIM);
  block(b, front, [l - 0.06, r], [3.02, 3.14], REACH + 0.07, {
    top: true,
    foot: true,
  });

  // Its underside, with the pressed panels in it.
  const under = ([from, to]: Span, [back, out]: Span, y: number) =>
    b.quad(
      front.at((from + to) / 2, (back + out) / 2, 9),
      front.at(from, back, y),
      front.at(to, back, y),
      front.at(to, out, y),
      front.at(from, out, y)
    );

  b.use(0x9a9a9a, 0x525252);
  under([l, r], [0, REACH], SOFFIT);
  b.use(CUT, 0x3c3c3c);

  for (const u of BAYS)
    under([u - 1.05, u + 1.05], [0.65, 1.75], SOFFIT - 0.02);

  b.use(LAMP_OFF, 0xffffff);

  const bulb = (at: Vec) => cube(b, at, [0.04, 0.04, 0.04]);

  const count = 27;

  for (let i = 0; i <= count; i++)
    bulb(
      front.at(
        l + 0.12 + ((r - l - 0.2) * i) / count,
        REACH - 0.09,
        SOFFIT - 0.05
      )
    );

  for (let i = 1; i < 6; i++)
    bulb(front.at(l + 0.12, REACH - 0.09 - i * 0.37, SOFFIT - 0.05));

  // BATS, in black letters with bulbs along them.
  for (const [i, letter] of [..."BATS"].entries()) {
    const u = MIDDLE - 1.05 + i * 0.7;
    b.use(DARK);
    letters(b, letter, u, 3.16, 0.74, REACH - 0.2, 0.17);
    b.use(LAMP_OFF, 0xffffff);
    letters(b, letter, u, 3.16, 0.74, REACH - 0.17, 0.045);
  }

  b.use(DARK);

  for (const x of [-1.05, -0.35, 0.35, 1.05]) {
    const u = MIDDLE + x;
    block(b, front, [u - 0.02, u + 0.02], [3.12, 3.8], REACH - 0.24, {
      back: REACH - 0.28,
    });
  }
}

/** The street: a shop window either side of the steps up to the door. */
function street(b: ModelBuilder) {
  const end = front.length;

  const shops: Span[] = [
    [0.72, 3.28],
    [end - 3.28, end - 0.72],
  ];

  const door: Span = [MIDDLE - 0.98, MIDDLE + 0.98];
  const [sill, head]: Span = [-0.35, 2.36];

  b.use(PAINT, 0x181818);
  pierced(
    b,
    front,
    [GROUND, SOFFIT],
    [
      [shops[0], [GROUND, head]],
      [door, [GROUND, head]],
      [shops[1], [GROUND, head]],
    ],
    SKIN
  );

  for (const across of shops) {
    // Glazed bricks under the glass.
    b.use(TILE, 0x101010);
    panel(b, front, across, [GROUND, sill], SKIN - 0.04);
    b.use(0x3c3c3c);

    for (let y = GROUND + 0.14; y < sill - 0.05; y += 0.14)
      panel(b, front, across, [y, y + 0.02], SKIN - 0.03);

    b.use(DARK, 0x7c7c7c);
    panel(b, front, across, [sill, head], 0.05);
    room(b, across, sill);

    b.use(TIMBER, 0x101010);
    const [l, r] = across;
    const transom = 1.62;
    block(b, front, across, [sill - 0.04, sill + 0.07], SKIN + 0.05, {
      top: true,
    });
    block(b, front, across, [transom, transom + 0.08], SKIN - 0.05, {
      foot: true,
    });
    block(b, front, across, [head - 0.07, head], SKIN - 0.05);

    for (const u of [l + 0.04, r - 0.04])
      block(b, front, [u - 0.04, u + 0.04], [sill, head], SKIN - 0.05);

    for (let i = 1; i < 4; i++) {
      const u = l + ((r - l) * i) / 4;
      panel(b, front, [u - 0.025, u + 0.025], [transom, head], SKIN - 0.08);
    }
  }

  wayIn(b, door, head);

  // A case for posters on each side of it.
  for (const u of [door[0] - 0.4, door[1] + 0.4]) {
    b.use(TIMBER);
    block(b, front, [u - 0.29, u + 0.29], [0.15, 1.58], SKIN + 0.09, {
      top: true,
      foot: true,
    });
    block(b, front, [u - 0.34, u + 0.34], [1.58, 1.66], SKIN + 0.14, {
      top: true,
      foot: true,
    });
    b.use(DARK, 0x282828);
    panel(b, front, [u - 0.21, u + 0.21], [0.25, 1.48], SKIN + 0.1);
    b.use(TRIM, 0x4c4c4c);
    panel(b, front, [u - 0.16, u + 0.16], [0.35, 0.72], SKIN + 0.11);
    panel(b, front, [u - 0.14, u + 0.14], [0.86, 1.38], SKIN + 0.11);
    b.use(STEEL);
    panel(b, front, [u - 0.1, u + 0.1], [0.94, 1.26], SKIN + 0.12);
  }

  // A drainpipe down each end.
  b.use(DARK);

  for (const u of [0.24, end - 0.24])
    block(b, front, [u - 0.05, u + 0.05], [GROUND, SOFFIT], SKIN + 0.12);
}

/** What shows of the bar through a shop window. */
function room(b: ModelBuilder, [l, r]: Span, sill: number) {
  b.use(STEEL, 0x4c4c4c);
  panel(b, front, [l + 0.15, r - 0.7], [sill + 0.05, sill + 0.75], 0.06);
  b.use(TRIM, 0xb0b0b0);
  panel(b, front, [r - 0.62, r - 0.2], [sill + 0.9, sill + 1.5], 0.06);
  b.use(LAMP_OFF, 0xffffff);

  for (const t of [0.22, 0.5, 0.78]) {
    const u = l + (r - l) * t;
    panel(b, front, [u - 0.05, u + 0.05], [1.3, 1.42], 0.065);
  }
}

/** Three white steps, and the timber door standing half open. */
function wayIn(b: ModelBuilder, [l, r]: Span, head: number) {
  b.use(PAINT, 0x1c1c1c);
  reveal(b, front, [l, r], [GROUND, head], [0.05, SKIN]);
  b.use(DARK, 0x565656);
  panel(b, front, [l, r], [GROUND, head], 0.05);
  b.use(TIMBER, 0x3a3a3a);
  panel(b, front, [l + 0.5, r - 0.62], [GROUND + 0.5, 1.45], 0.07);
  b.use(STEEL, 0x2a2a2a);

  for (const y of [-0.8, 0, 0.72])
    panel(b, front, [l + 0.6, r - 0.72], [y, y + 0.58], 0.075);

  b.use(LAMP_OFF, 0xe0e0e0);
  panel(b, front, [l + 0.5, r - 0.62], [1.55, 1.95], 0.07);
  b.use(TRIM, 0x202020);

  for (let i = 0; i < 3; i++)
    block(
      b,
      front,
      [l, r],
      [GROUND, GROUND + 0.27 + i * 0.17],
      SKIN + 0.42 - i * 0.16,
      { top: true }
    );
}

/** The eye with teeth that hangs over the door, its name on both faces. */
function eye(b: ModelBuilder) {
  const y = 1.98;
  const [near, far] = [front.at(MIDDLE, 0.62, y), front.at(MIDDLE, 2.02, y)];
  const centre = front.at(MIDDLE, 1.32, y);
  const out: Vec = [far[0] - near[0], 0, far[2] - near[2]];

  const across = (u: number, up: number, by: number): Vec => [
    centre[0] + out[0] * u + front.way[0] * by,
    y + up,
    centre[2] + out[2] * u + front.way[1] * by,
  ];

  /** Half the eye's height, that far along it. */
  const lid = (u: number, tall: number) => tall * (1 - (2 * u) ** 2);

  b.use(TRIM, 0x505050);
  const teeth = 14;

  for (const s of [-1, 1])
    for (let i = 0; i < teeth; i++) {
      const [u, v] = [i / teeth - 0.5, (i + 1) / teeth - 0.5];
      const m = (u + v) / 2;
      b.quad(
        across(m, 0, -9),
        across(u, 0, 0),
        across(v, 0, 0),
        across(v, lid(v, 0.24) * s, 0),
        across(u, lid(u, 0.24) * s, 0)
      );
      b.triangle(
        across(m, 0, -9),
        across(u, lid(u, 0.24) * s, 0),
        across(v, lid(v, 0.24) * s, 0),
        across(m * 1.06, (lid(m, 0.24) + 0.09) * s, 0)
      );
    }

  for (const face of [-1, 1]) {
    b.use(TILE, 0x383838);
    const rim: Vec[] = [];

    for (const s of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const u = (i / 8 - 0.5) * -s;
        rim.push(across(u * 0.88, lid(u, 0.2) * s, 0.02 * face));
      }

    b.polygon(across(0, 0, -9 * face), rim);
    b.use(TRIM, 0xb0b0b0);
    const size = 0.24;
    const start = (widthOf("BATS") * size) / 2 / Math.hypot(out[0], out[2]);
    const way = Math.hypot(out[0], out[2]);

    // Each face reads from its own left.
    const from = across(start * face, -0.12, 0.03 * face);
    sign(b, "BATS", from, [(-out[0] / way) * face, (-out[2] / way) * face], {
      size,
      depth: 0.01,
    });
  }

  b.use(DARK);

  for (const u of [-0.2, 0, 0.2]) {
    const at = across(u, 0, 0);
    cube(b, [at[0], (y + 0.2 + SOFFIT) / 2, at[2]], [0.012, 0.16, 0.012]);
  }
}

function create() {
  const b = new FlatLetters();
  b.use(PAINT);
  panel(b, flank, [0, flank.length], [GROUND, 10.15], 0.03);
  upstairs(b);
  piers(b);
  crown(b);
  canopy(b);
  street(b);
  eye(b);

  return { solid: b.build() };
}

export const bats: Civic = {
  id: "bats",
  name: "BATS Theatre",
  osm: 643601943,
  site: [1749424.4, 5427114.6, 3.5],
  create,
};
