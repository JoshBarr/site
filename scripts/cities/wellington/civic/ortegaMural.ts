import type { Elevation, Span } from "./elevation";
import { strip } from "./chapelParts";
import { painter, type Point } from "./painting";

// The mural on Ortega's front, in greys: a fish with a man's arms and a trident,
// a mermaid with a bowl, and the old columns that they lean on, under the sea.
// It's drawn on the photo's own grid, across and down.

const grey = (k: number) => Math.round(k) * 0x010101;

const [LEFT, TOP] = [-1.2, 9.35];

const at = (x: number, y: number): Span => [
  LEFT + (x - 18) / 185,
  TOP - (y - 20) / 183,
];

const { ribbon, shape, disc } = painter(at);

/** From light at the top to deep at the bottom, with streaks across it. */
function sea(e: Elevation) {
  const rows = [0xa6, 0xa0, 0x98, 0x8c, 0x86, 0x80, 0x78, 0x6c, 0x64, 0x5c];

  rows.forEach((tone, i) => {
    const [, low] = at(0, 48 + (i + 1) * 84);
    const [, high] = at(0, 48 + i * 84);
    e.b.use(grey(tone));
    strip(e, [at(42, 0)[0], at(972, 0)[0]], [low, high], 0.03);
  });

  for (const [tone, points] of [
    [
      0xb8,
      [
        [60, 80, 4],
        [230, 66, 16],
        [420, 130, 12],
        [650, 100, 4],
      ],
    ],
    [
      0xb4,
      [
        [380, 215, 4],
        [520, 175, 20],
        [700, 160, 14],
        [960, 190, 3],
      ],
    ],
    [
      0x74,
      [
        [380, 250, 3],
        [560, 235, 12],
        [740, 222, 3],
      ],
    ],
    [
      0x96,
      [
        [45, 350, 3],
        [240, 330, 12],
        [300, 340, 3],
      ],
    ],
    [
      0x92,
      [
        [840, 330, 3],
        [910, 345, 14],
        [968, 338, 6],
      ],
    ],
    [
      0x98,
      [
        [45, 470, 10],
        [120, 465, 14],
        [290, 482, 3],
      ],
    ],
    [
      0x9a,
      [
        [735, 480, 6],
        [880, 488, 14],
        [970, 484, 10],
      ],
    ],
    [
      0x84,
      [
        [45, 625, 5],
        [150, 610, 16],
        [290, 640, 4],
      ],
    ],
    [
      0x80,
      [
        [735, 668, 4],
        [860, 655, 12],
        [968, 672, 4],
      ],
    ],
    [
      0x7c,
      [
        [240, 800, 4],
        [480, 786, 14],
        [735, 806, 4],
      ],
    ],
    [
      0x4e,
      [
        [45, 850, 20],
        [400, 858, 26],
        [972, 850, 18],
      ],
    ],
  ] as const)
    ribbon(e, tone, 0.036, points);
}

/** A fluted shaft, from its head down. */
function shaft(e: Elevation, [l, r]: Span, head: number) {
  shape(e, 0xa6, 0.042, [
    [l, head],
    [r, head],
    [r, 872],
    [l, 872],
  ]);

  for (let i = 1; i < 6; i++) {
    const x = l + ((r - l) * i) / 6;
    ribbon(e, 0x82, 0.047, [
      [x, head, 5],
      [x, 872, 5],
    ]);
  }
}

function columns(e: Elevation) {
  shaft(e, [115, 235], 588);
  shape(e, 0xb0, 0.047, [
    [78, 545],
    [260, 545],
    [235, 588],
    [100, 588],
  ]);
  shape(e, 0xa0, 0.047, [
    [80, 490],
    [256, 490],
    [256, 541],
    [80, 541],
  ]);
  shaft(e, [797, 912], 660);
  shape(e, 0xb0, 0.047, [
    [770, 592],
    [940, 592],
    [925, 662],
    [785, 662],
  ]);
  disc(e, 0xa4, 0.05, [790, 636, 44], 14);
  disc(e, 0x84, 0.053, [790, 636, 28], 12);
  disc(e, 0xb0, 0.056, [790, 636, 16]);
}

function fish(e: Elevation) {
  // His trident, behind his hand.
  ribbon(e, 0xb8, 0.05, [
    [128, 70, 7],
    [120, 155, 8],
    [58, 592, 9],
  ]);
  ribbon(e, 0x5c, 0.052, [
    [76, 98, 6],
    [88, 136, 7],
    [120, 154, 9],
    [156, 138, 7],
    [174, 104, 6],
  ]);

  for (const [x, y] of [
    [74, 86],
    [130, 54],
    [176, 92],
  ])
    shape(e, 0x5c, 0.054, [
      [x, y],
      [x + 12, y + 24],
      [x - 10, y + 24],
    ]);

  // His tail, body and head, darker down the back.
  ribbon(e, 0xb4, 0.056, [
    [156, 700, 14],
    [110, 728, 36],
    [58, 768, 58],
  ]);
  ribbon(e, 0xac, 0.056, [
    [152, 700, 14],
    [185, 740, 34],
    [214, 794, 50],
  ]);
  ribbon(e, 0x9c, 0.06, [
    [352, 116, 34],
    [286, 150, 104],
    [246, 230, 128],
    [200, 330, 146],
    [168, 430, 112],
    [190, 530, 82],
    [206, 610, 60],
    [150, 706, 16],
  ]);
  ribbon(e, 0x60, 0.063, [
    [232, 150, 8],
    [172, 260, 24],
    [126, 350, 28],
    [128, 450, 26],
    [168, 540, 18],
    [182, 620, 8],
  ]);
  ribbon(e, 0xc8, 0.063, [
    [296, 200, 26],
    [250, 290, 44],
    [214, 390, 48],
    [208, 480, 40],
    [220, 570, 30],
    [190, 660, 14],
  ]);
  shape(e, 0xc4, 0.066, [
    [226, 140],
    [280, 98],
    [356, 92],
    [374, 112],
    [306, 164],
    [290, 200],
    [250, 226],
    [218, 200],
  ]);
  ribbon(e, 0x48, 0.069, [
    [304, 166, 5],
    [334, 132, 12],
    [374, 116, 14],
  ]);
  ribbon(e, 0xb4, 0.072, [
    [300, 182, 16],
    [340, 158, 18],
    [370, 142, 8],
  ]);
  disc(e, 0xe0, 0.07, [287, 122, 17]);
  disc(e, 0x3c, 0.074, [288, 122, 8], 8);

  // His arms: one with the trident, and one on the window's frame.
  ribbon(e, 0x8a, 0.076, [
    [176, 232, 56],
    [112, 262, 58],
    [74, 330, 46],
    [76, 400, 32],
    [76, 446, 28],
  ]);
  ribbon(e, 0x8a, 0.076, [
    [326, 236, 44],
    [350, 290, 60],
    [384, 338, 40],
    [310, 350, 36],
    [250, 380, 30],
  ]);

  for (const [x, y, radius] of [
    [395, 103, 8],
    [424, 88, 11],
    [455, 64, 16],
  ])
    disc(e, 0xd8, 0.045, [x, y, radius]);
}

function mermaid(e: Elevation) {
  // Her hair, blown out behind.
  const curls: readonly (readonly [number, readonly Point[]])[] = [
    [
      0xb4,
      [
        [748, 150, 24],
        [716, 104, 20],
        [722, 58, 5],
      ],
    ],
    [
      0x86,
      [
        [762, 140, 24],
        [752, 88, 20],
        [782, 50, 5],
      ],
    ],
    [
      0xc0,
      [
        [776, 140, 26],
        [796, 84, 22],
        [846, 54, 5],
      ],
    ],
    [
      0x7c,
      [
        [790, 146, 26],
        [838, 100, 22],
        [902, 76, 5],
      ],
    ],
    [
      0xb8,
      [
        [798, 160, 26],
        [868, 134, 22],
        [944, 120, 5],
      ],
    ],
    [
      0x88,
      [
        [800, 176, 24],
        [870, 172, 22],
        [936, 196, 5],
      ],
    ],
    [
      0xbc,
      [
        [798, 188, 18],
        [850, 212, 18],
        [908, 218, 4],
      ],
    ],
  ];

  curls.forEach(([tone, points], i) =>
    ribbon(e, tone, 0.05 + i * 0.002, points)
  );

  // A plain outline, in one tone.
  const pale = 0xcc;
  ribbon(e, pale, 0.066, [
    [782, 206, 34],
    [788, 246, 40],
    [798, 272, 122],
    [796, 340, 92],
    [800, 400, 82],
    [800, 470, 108],
  ]);
  ribbon(e, pale, 0.068, [
    [764, 280, 36],
    [690, 284, 34],
    [610, 236, 28],
    [544, 192, 16],
  ]);
  ribbon(e, pale, 0.068, [
    [850, 282, 38],
    [880, 370, 34],
    [894, 450, 24],
    [890, 530, 26],
  ]);
  disc(e, pale, 0.07, [774, 186, 32], 12);
  ribbon(e, 0x8c, 0.066, [
    [540, 196, 5],
    [536, 284, 10],
  ]);

  // Her tail, over the column and down its side.
  const tail: readonly Point[] = [
    [798, 462, 112],
    [792, 520, 118],
    [850, 572, 104],
    [920, 622, 76],
    [924, 684, 52],
    [880, 748, 18],
  ];

  ribbon(e, 0xa8, 0.072, tail);
  ribbon(
    e,
    0xc4,
    0.075,
    tail.map(([x, y, wide]): Point => [x + 14, y - 10, wide * 0.36])
  );
  ribbon(
    e,
    0x78,
    0.075,
    tail.map(([x, y, wide]): Point => [
      x - wide * 0.3,
      y + wide * 0.22,
      wide * 0.18,
    ])
  );
  ribbon(e, 0xc0, 0.072, [
    [880, 746, 14],
    [820, 742, 28],
    [756, 702, 5],
  ]);
  ribbon(e, 0x8c, 0.072, [
    [880, 746, 14],
    [884, 790, 36],
    [908, 836, 5],
  ]);

  // The bowl that she's holding something over.
  shape(e, 0x7c, 0.056, [
    [468, 292],
    [608, 292],
    [576, 332],
    [548, 344],
    [520, 344],
    [492, 332],
  ]);
  shape(e, 0x7c, 0.056, [
    [518, 344],
    [552, 344],
    [562, 356],
    [508, 356],
  ]);
  ribbon(e, 0x50, 0.06, [
    [468, 296, 6],
    [608, 296, 6],
  ]);
}

/** On the wall's own face, which it covers. */
export function mural(e: Elevation) {
  sea(e);
  columns(e);
  fish(e);
  mermaid(e);

  // A clownfish, by the left column's foot.
  shape(e, 0x84, 0.052, [
    [118, 824],
    [136, 804],
    [170, 806],
    [190, 824],
    [170, 842],
    [136, 844],
  ]);
  shape(e, 0x84, 0.052, [
    [98, 814],
    [120, 824],
    [98, 838],
  ]);

  for (const x of [134, 160])
    ribbon(e, 0xd8, 0.055, [
      [x, 806, 9],
      [x + 2, 842, 9],
    ]);
}
