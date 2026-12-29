import { strip } from "./chapelParts";
import type { Elevation, Span } from "./elevation";
import { widthOf } from "./letters";
import { painter, type Point } from "./painting";

// The two fish of the Wellington Sea Market: the slim one on today's signs, and
// the big one with scales that's painted on the wall over the car park, with
// the name under it. Each is drawn on its photo's own grid.

const CREAM = 0xd6;

/** A line of letters as wide as `span`, whatever their height comes to. */
export function fitted(
  e: Elevation,
  text: string,
  [l, r]: Span,
  y: number,
  v: number,
  weight = 0.2
) {
  e.letters(text, [(l + r) / 2, y, v], (r - l) / widthOf(text), {
    depth: 0,
    flat: true,
    weight,
  });
}

/** The slim fish, its nose to the right: `long` m of it about a place. */
export function slimFish(
  e: Elevation,
  [u, y]: Span,
  long: number,
  v: number,
  { fish = CREAM, sea = 0x40 } = {}
) {
  // The photo's taken from one side, so its lines run uphill.
  const { ribbon, shape, disc } = painter((x, z) => [
    u + ((x - 388) / 137) * long,
    y - ((z - 607 + 0.12 * (x - 388)) / 146) * long,
  ]);

  shape(e, fish, v, [
    [326, 602],
    [350, 611],
    [350, 619],
    [332, 616],
  ]);
  shape(e, fish, v, [
    [332, 616],
    [350, 618],
    [350, 627],
    [320, 648],
    [318, 646],
  ]);
  ribbon(e, fish, v, [
    [349, 618.5, 11],
    [360, 616.5, 27],
    [370, 613.5, 35],
    [385, 611, 40],
    [400, 609, 42],
    [415, 607, 40],
    [430, 604, 34],
    [440, 602, 28],
    [450, 600.5, 17],
    [457, 600, 2],
  ]);

  // Its dark side, with the hatching over it, a stripe and a fin.
  ribbon(e, sea, v + 0.004, [
    [352, 617.5, 7],
    [362, 617, 14],
    [380, 616, 18],
    [400, 613.5, 21],
    [412, 611, 22],
    [422, 608, 20],
    [428, 605, 14],
  ]);

  for (let i = 0; i < 8; i++) {
    const [x, z] = [363 + i * 6.2, 612 - i * 1.4];
    ribbon(e, sea, v + 0.004, [
      [x, z, 3],
      [x + 4, z - 9, 1],
    ]);
  }

  ribbon(e, fish, v + 0.008, [
    [358, 616.5, 2],
    [375, 614.5, 3],
    [392, 612.5, 3.5],
    [401, 612.3, 2],
  ]);
  shape(e, fish, v + 0.008, [
    [404, 611],
    [409, 606],
    [416, 603],
    [421, 606],
    [419, 612],
    [414, 616.5],
  ]);
  ribbon(e, sea, v + 0.012, [
    [409, 611, 2],
    [416, 607, 3],
  ]);

  // Two strokes for its gills, and its eye.
  ribbon(e, sea, v + 0.004, [
    [431, 598, 2],
    [431, 608, 4],
    [434, 613, 4],
    [437, 606, 3],
  ]);
  disc(e, sea, v + 0.004, [443, 601, 5.5]);
  disc(e, fish, v + 0.008, [443, 601, 4.4]);
  disc(e, sea, v + 0.012, [443.5, 602, 1.6], 6);

  for (const [p, q] of [
    [
      [334, 610, 2],
      [344, 614, 3],
    ],
    [
      [328, 636, 2],
      [343, 625, 3],
    ],
  ] satisfies [Point, Point][])
    ribbon(e, sea, v + 0.004, [p, q]);
}

/** Across from the front's corner and down from the top, m from the photo. */
const at = (x: number, y: number): Span => [
  (x - 1425) / 188,
  4.2 - (y - 30) / 188,
];

const WHITE = 0xdc;
const INK = 0x3a;
const DEEP = 0x62;

/** Two lamps over the wall light it, so what's painted there shows at night. */
const LIT = 0.32;
const { ribbon, shape, disc } = painter(at, LIT);

const lit = (e: Elevation, tone: number) =>
  e.b.use(tone * 0x010101, Math.round(tone * LIT) * 0x010101);

/** The big fish, white in black outlines over the dark diamond behind it. */
function bigFish(e: Elevation) {
  const v = 0.036;

  const outline: Point[] = [
    [588, 202, 70],
    [620, 200, 80],
    [660, 201.5, 121],
    [700, 201.5, 155],
    [740, 203.5, 163],
    [780, 205.5, 167],
    [820, 202, 166],
    [860, 200, 148],
    [900, 201, 108],
    [940, 197, 50],
    [962, 190, 3],
  ];

  const tail: Point[][] = [
    [
      [546, 148, 7],
      [570, 160, 17],
      [590, 178, 30],
      [606, 190, 42],
    ],
    [
      [548, 254, 7],
      [575, 238, 17],
      [592, 224, 28],
      [606, 212, 42],
    ],
  ];

  const fin = [
    [664, 132],
    [700, 106],
    [745, 84],
    [790, 76],
    [822, 77],
    [832, 85],
    [828, 122],
    [700, 146],
    [668, 146],
  ] as const;

  // Black a little wider all round, then white on it.
  for (const [tone, more, out] of [
    [INK, 6, v],
    [WHITE, 0, v + 0.005],
  ]) {
    shape(
      e,
      tone,
      out,
      fin.map(([x, y]) => [
        x + Math.sign(x - 750) * (more / 2),
        y - (y < 120 ? more / 2 : 0),
      ])
    );

    for (const line of [...tail, outline])
      ribbon(
        e,
        tone,
        out,
        line.map(([x, y, wide]): Point => [x, y, wide + more])
      );
  }

  // Slots along its fin.
  for (const [x, y, wide, long] of [
    [681, 127, 9, 9],
    [694, 122, 9, 11],
    [711, 115, 10, 15],
    [727, 110, 10, 18],
    [746, 106, 10, 22],
    [763, 104, 11, 24],
    [780, 103, 10, 25],
    [797, 103, 10, 26],
    [813, 104, 9, 27],
  ])
    ribbon(e, DEEP, v + 0.01, [
      [x + 1.5, y - long / 2, wide],
      [x - 1.5, y + long / 2, wide],
    ]);

  // Its side, and the net of scales over that.
  ribbon(e, DEEP, v + 0.01, [
    [597, 202.5, 6],
    [610, 200, 36],
    [640, 198.5, 68],
    [680, 200, 106],
    [700, 200.5, 124],
    [740, 198.5, 142],
    [780, 198.5, 149],
    [820, 198.5, 143],
    [850, 198, 128],
    [880, 199, 102],
    [910, 200, 70],
    [935, 199, 30],
    [942, 193, 4],
  ]);

  const net: Point[][] = [
    [
      [655, 156, 5],
      [632, 190, 7],
      [634, 230, 6],
    ],
    [
      [686, 142, 6],
      [650, 186, 7],
      [653, 240, 7],
    ],
    [
      [716, 134, 6],
      [676, 186, 7],
      [682, 252, 7],
    ],
    [
      [744, 129, 6],
      [702, 186, 7],
      [708, 262, 7],
    ],
    [
      [772, 128, 6],
      [728, 186, 7],
      [734, 266, 8],
    ],
    [
      [800, 130, 6],
      [752, 186, 7],
      [762, 268, 8],
    ],
    [
      [820, 134, 6],
      [778, 176, 7],
      [790, 268, 8],
    ],
    [
      [838, 136, 6],
      [806, 172, 7],
      [798, 194, 6],
    ],
    [
      [610, 196, 5],
      [680, 158, 8],
      [780, 136, 6],
    ],
    [
      [618, 222, 5],
      [700, 176, 8],
      [826, 156, 6],
    ],
    [
      [642, 238, 5],
      [720, 194, 8],
      [812, 178, 6],
    ],
    [
      [668, 250, 5],
      [716, 220, 8],
      [768, 200, 7],
    ],
    [
      [700, 258, 6],
      [736, 236, 8],
      [776, 224, 6],
    ],
  ];

  for (const line of net) ribbon(e, WHITE, v + 0.015, line, 2);

  // Its side fin, its gill, its eye and its mouth.
  shape(e, WHITE, v + 0.02, [
    [762, 194],
    [820, 203],
    [826, 210],
    [784, 246],
    [764, 222],
  ]);

  for (const [y, end] of [
    [198, 206],
    [210, 207.5],
    [222, 210],
    [232, 212],
  ])
    ribbon(e, DEEP, v + 0.025, [
      [767 + (y - 198) * 0.4, y, 6],
      [816, end, 2],
    ]);

  ribbon(e, WHITE, v + 0.02, [
    [860, 143, 6],
    [838, 175, 8],
    [828, 205, 9],
    [834, 235, 12],
    [848, 268, 16],
  ]);
  disc(e, WHITE, v + 0.02, [874, 187, 15], 14);
  disc(e, DEEP, v + 0.025, [872, 189, 10.5], 12);
  disc(e, WHITE, v + 0.03, [878, 184, 7.5]);

  for (const line of [
    [
      [845, 202, 4],
      [855, 218, 7],
      [872, 226, 4],
    ],
    [
      [838, 214, 4],
      [852, 234, 8],
      [877, 243, 5],
    ],
    [
      [897, 229, 4],
      [911, 218, 6],
      [925, 198, 4],
    ],
  ] satisfies Point[][])
    ribbon(e, WHITE, v + 0.02, line);
}

/** A small squid, standing on its arms. */
function squid(e: Elevation) {
  const v = 0.034;
  shape(e, INK, v, [
    [104, 436],
    [120, 415],
    [138, 436],
    [128, 446],
    [113, 446],
  ]);
  ribbon(e, INK, v, [
    [120, 440, 16],
    [118, 466, 14],
    [118, 490, 10],
  ]);

  for (const [x, y] of [
    [98, 494],
    [106, 500],
    [116, 546],
    [126, 546],
    [142, 496],
  ])
    ribbon(e, INK, v, [
      [118, 484, 5],
      [(118 + x) / 2 - 3, (484 + y) / 2, 4],
      [x, y, 3],
    ]);
}

/** All that's painted on the wall over the car park. */
export function seaWall(e: Elevation) {
  shape(e, DEEP + 4, 0.03, [
    [318, 330],
    [430, 243],
    [560, 176],
    [760, 126],
    [960, 176],
    [1100, 243],
    [1215, 325],
    [1090, 500],
    [950, 680],
    [845, 800],
    [700, 800],
  ]);
  bigFish(e);
  squid(e);

  /** Letters from one place across the photo to another. */
  const line = (
    text: string,
    [l, r]: Span,
    y: number,
    tone: number,
    weight?: number,
    v = 0.044
  ) => {
    lit(e, tone);
    fitted(e, text, [at(l, 0)[0], at(r, 0)[0]], at(0, y)[1], v, weight);
  };

  // Each has a black edge under it, or a shadow down to the left.
  line("SEA MARKET", [256, 1278], 586, INK, 0.27, 0.036);
  line("SEA MARKET", [268, 1290], 574, WHITE, 0.24);
  line("WELLINGTON", [396, 796], 407, INK, 0.27, 0.036);
  line("WELLINGTON", [397, 797], 406, 0xb8, 0.2);
  line("DINE IN OR TAKEAWAY", [436, 1150], 676, INK, 0.21, 0.036);
  line("DINE IN OR TAKEAWAY", [434, 1147], 674, WHITE, 0.14);
  line("FISH MARKET", [95, 345], 221, WHITE);
  line("PHONE", [1180, 1380], 202, WHITE, 0.22);
  line("384 8461", [1138, 1420], 260, WHITE, 0.22);
  line("FRESH SEAFOOD", [-330, 18], 221, WHITE);
  disc(e, 0xb8, 0.044, [54, 196, 13]);

  // Whose car park it is.
  const [l, top] = at(1043, 300);
  const [r, low] = at(1180, 356);
  lit(e, WHITE);
  e.block([l, r], [low, top], 0.05, 0.02);
  lit(e, 0x46);
  strip(e, [l, r], [low, low + 0.06], 0.054);
  fitted(e, "CUSTOMER CAR", [l + 0.1, r - 0.1], top - 0.14, 0.054);
  fitted(e, "PARKING ONLY", [l + 0.1, r - 0.1], top - 0.21, 0.054);
}
