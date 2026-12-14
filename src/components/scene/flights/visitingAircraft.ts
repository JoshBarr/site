import type { Vec } from "../models/builder";
import {
  airfoil,
  cabin,
  tail,
  wheel,
  fin,
  flyingSurface,
  wheels,
  type Chord,
} from "./aircraftParts";
import type { AirframeBuilder, Section } from "./aircraftModels";
import { profiles } from "./visitorProfiles";
import {
  visitors,
  wingHeights,
  type Visitor,
  type VisitorId,
} from "./visitors";

const white = 0xeeeeee,
  grey = 0xbcbcbc,
  alloy = 0x7c7c7c,
  dark = 0x222222;

type Profile = typeof profiles.high;

// Convert the elevation to loft centres and radii, preserving clearances
// between the wing, floor and propeller when adapting a related type.
function fuselage(b: AirframeBuilder, d: Visitor, p: Profile) {
  const beam = Math.max(...p.body.map((row) => row[1]));
  const scale = d.width / beam;
  let body = p.body;

  if (d.radial) {
    body = [
      [48, beam * 0.86, beam * 0.86, -beam * 0.86],
      [63, beam, beam, -beam],
      [156, beam, beam, -beam],
      [179, beam * 0.9, beam * 0.85, -beam * 0.85],
      ...p.body.filter((row) => row[0] > 180),
    ];
  }

  cabin(
    b,
    body.map(([z, x, top, bottom]) => [
      z,
      x * scale,
      (top + bottom) / 2,
      (top - bottom) / 2,
    ]),
    p.corner
  );
  b.sides = b.close ? 20 : b.medium ? 12 : b.far ? 5 : 8;

  if (d.radial && b.medium) {
    b.use(dark).shell([
      [46, d.width * 0.76, 0],
      [52, d.width * 0.77, 0],
    ]);

    if (b.close)
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * Math.PI) / 9;
        b.use(alloy).cylinder(
          [0, 0, 46],
          [Math.cos(a) * d.width * 0.74, Math.sin(a) * d.width * 0.74, 46],
          4
        );
      }
  }

  const f = d.family;

  if (f === "airliner" || f === "business") {
    const y = f === "business" ? -42 : -39;
    b.use(white).shell([
      [295, 7, y, 4],
      [383, d.width * 0.74, y, 16],
      [486, d.width * 0.92, y, 21],
      [571, d.width * 0.79, y, 18],
      [659, 6, y + 4, 3],
    ]);
  }

  if (f === "transport") {
    for (const s of [-1, 1]) {
      b.use(white).shell(
        [
          [307, 3, -31],
          [356, 16, -37, 21],
          [416, 19, -40, 26],
          [541, 19, -40, 26],
          [596, 14, -35, 19],
          [642, 3, -21],
        ],
        s * d.width * 0.88
      );

      if (b.close)
        b.use(grey).cylinder([s * 37, -44, 618], [s * 17, 40, 836], 1.6);
    }
  }

  if (f === "crop" && b.medium) {
    b.use(alloy).cylinder([0, 93, 391], [0, 109, 391], 18);
    b.use(grey).shell([
      [299, 23, -35, 14],
      [356, 34, -49, 26],
      [413, 31, -51, 25],
      [466, 12, -46, 12],
    ]);
    b.use(dark).box([-24, -76, 373], [24, -66, 408]);
  }

  if (f === "biplane" && b.medium) {
    for (const z of [293, 444]) {
      b.use(0x383838).shell([
        [z - 49, 3, 52, 4],
        [z - 32, 25, 52, 7],
        [z + 17, 30, 52, 8],
        [z + 44, 18, 51, 6],
        [z + 48, 4, 51, 4],
      ]);
      b.use(alloy).slab(
        [
          [-25, 52, z - 42],
          [25, 52, z - 42],
          [20, 77, z - 29],
          [-20, 77, z - 29],
        ],
        [0, 0, 2]
      );
      b.use(0x4b4b4b).shell([
        [z + 17, 14, 54, 10],
        [z + 32, 13, 54, 13],
        [z + 47, 6, 54, 8],
      ]);
    }
  }

  if (f === "boat") {
    // Single step under the cockpit. The upper wing carries the pusher.
    b.use(grey).shell([
      [15, 5, -13, 5],
      [112, 41, -41, 18],
      [233, 61, -54, 20],
      [420, 55, -57, 22],
      [443, 51, -58, 19],
    ]);
    b.use(white).shell([
      [309, 9, 74, 19],
      [350, 37, 111, 49],
      [421, 32, 89, 89],
      [476, 15, 76, 75],
    ]);

    for (const s of [-1, 1])
      b.use(white).shell(
        [
          [311, 6, -36],
          [372, 30, -43, 23],
          [442, 29, -43, 21],
          [501, 4, -33],
        ],
        s * 137
      );
  }
}

function empennage(b: AirframeBuilder, d: Visitor, p: Profile) {
  const [height, half, front, back, lead, trail, rise] = p.stab;

  const ordinary =
    (d.family === "sport" || d.family === "twin" || d.family === "business") &&
    !d.tTail;

  const y = ordinary ? 22 : d.tTail ? p.fin.at(-1)![0] - 6 : height;
  const rows = p.fin;

  if (b.id === "M20P")
    tail(b, [
      [19, 742, 988, 11],
      [81, 785, 975, 10],
      [190, 779, 921, 6],
    ]);
  else tail(b, rows);
  const x = ordinary ? half * 1.1 : half;
  const start = ordinary ? front - 39 : front;
  airfoil(
    b,
    [
      [0, y, start, back, 14],
      [
        x * 0.63,
        y + rise * 0.63,
        start + (lead - start) * 0.63,
        back + (trail - back) * 0.63,
        10,
      ],
      [x - 7, y + rise, lead, trail, 7],
      [x, y + rise, lead + 5, trail - 5, 4],
    ],
    x * 0.43
  );

  if (!b.close) return;
  const [top, a, c] = rows.at(-1)!;
  b.sides = 8;

  if (!d.tTail && b.id !== "M20P")
    b.use(alloy).cylinder(
      [0, top - 3, (a + c) / 2],
      [0, top + 4, (a + c) / 2],
      3
    );
}

// Use the actual wing stations to put struts, flying wires and fairings
// on the skin, even with different sweep and dihedral across variants.
function wing(b: AirframeBuilder, d: Visitor) {
  const { family: f, high, width: w } = d;
  const half = (d.span * 500) / d.length;

  const boat = f === "boat",
    bi = f === "biplane",
    jet = f === "airliner",
    crop = f === "crop";

  const root = high && f === "twin" ? 76 : wingHeights[f][0];

  const y = boat
    ? wingHeights.boat[1]
    : d.tip[1] * 1000 - (d.winglets ? 52 : 0);

  const [nose, chord, sweep, taper] = d.wing;
  const end = boat ? half * 0.86 : half - (d.winglets ? 14 : 0);

  const front = nose + sweep,
    back = front + chord * taper;

  const t = chord * (f === "glider" ? 0.12 : jet ? 0.106 : 0.143);
  const kink = jet ? 0.34 : crop ? 0.61 : high ? 0.5 : 0.42;
  const bend = high || crop ? 0 : kink;
  const mid = b.id === "CORS" ? -111 : root + (y - root) * bend;

  const stations: Chord[] = [
    [0, root, nose, nose + chord, t],
    [
      end * kink,
      mid,
      nose + sweep * (jet ? 0.28 : bend),
      nose + chord + (back - nose - chord) * (jet ? 0.04 : bend),
      t * 0.86,
    ],
    [
      end * 0.82,
      root + (y - root) * 0.78,
      nose + sweep * 0.78,
      nose + chord + (back - nose - chord) * 0.78,
      t * (0.33 + 0.53 * taper),
    ],
    [end - 12, y, front, back, t * taper * 0.88],
    [end - 4, y, front + 1, back - 2, t * taper * 0.76],
    [end, y, front + 4, back - 5, t * taper * 0.5],
  ];

  if (jet) {
    stations[2] = [end * 0.84, y - 12, front - 76, back - 21, 9];
    stations[3] = [end - 24, y - 5, front - 30, back - 6, 5];
  }

  airfoil(b, stations, end * 0.58);

  if (bi || boat) {
    const top = boat ? 107 : 141;

    const lead = boat ? 299 : 150,
      depth = boat ? 123 : 175,
      sweep = boat ? 30 : d.wing[2];

    const ty = top + (boat ? -31 : 6);
    airfoil(
      b,
      [
        [0, top, lead, lead + depth, 21],
        [
          half * 0.6,
          top + (ty - top) * 0.6,
          lead + sweep * 0.6,
          lead + depth + sweep * 0.6,
          18,
        ],
        [half - 16, ty, lead + sweep, lead + sweep + depth - 9, 14],
        [half, ty, lead + sweep + 11, lead + sweep + depth - 25, 8],
      ],
      half * 0.6
    );

    if (bi && !b.far)
      for (const s of [-1, 1]) {
        const x = s * half * 0.63;
        b.sides = b.close ? 10 : 6;

        for (const u of [0.16, 0.79]) {
          const a: Vec = [
            x,
            root + (y - root) * 0.63,
            nose + sweep * 0.63 + chord * u,
          ];

          const c: Vec = [x, top + 4, lead + sweep * 0.63 + depth * u];
          b.use(0x777777).cylinder(a, c, 4);
          b.cylinder(
            [s * 29, 28, lead + depth * u + 37],
            [s * 87, top, lead + depth * u + 10],
            3
          );

          if (b.close) {
            b.use(alloy).cylinder(a, [s * 85, top, lead + depth * u], 0.85);
            b.cylinder(c, [s * 46, root + 12, nose + chord * u], 0.85);
          }
        }
      }
  }

  for (const s of [-1, 1]) {
    if (d.winglets) {
      b.use(white).loft(
        [
          [end - 4, y, front, back],
          [end + 4, y + 10, front + 5, back],
          [half - 3, y + 47, back - 22, back + 6],
          [half - 2, y + 52, back - 14, back + 5],
        ].map(([x, v, a, c]) => [
          [s * (x - 2), v, a],
          [s * (x + 2), v, a],
          [s * (x + 1), v, c],
          [s * (x - 1), v, c],
        ])
      );
    }

    if (f === "trainerJet") {
      b.use(white).shell(
        [
          [247, 2, y],
          [269, 15, y],
          [315, 21, y],
          [407, 21, y],
          [477, 16, y],
          [498, 3, y],
        ],
        s * (half - 20)
      );
    }

    if (b.far) continue;

    if (high && d.struts !== false && d.engines === 1) {
      b.sides = b.close ? 10 : 6;

      for (const u of d.tailwheel ? [0.18, 0.8] : [0.27]) {
        const a: Vec = [s * w * 0.73, -w * 0.57, nose + chord * 0.37];
        const c: Vec = [s * end * 0.47, root, nose + chord * u];
        b.use(white).cylinder(a, c, 4);

        if (b.close) b.use(grey).cylinder([c[0], root - 6, c[2]], c, 7);
      }
    }

    if (jet || f === "business" || f === "commuter") {
      for (const [x, h, , z] of stations.slice(1, 3)) {
        b.use(grey).shell(
          [
            [z - 56, 2, h - 2],
            [z - 23, 5, h - 4],
            [z + 5, 4, h - 6],
            [z + 25, 1, h - 9],
          ],
          s * x
        );
      }
    }

    if (!b.close) continue;
    // Position light fairing and pitot tube.
    b.sides = 10;
    b.use(alloy).shell(
      [
        [front + 1, 1, y],
        [front + 7, 3, y],
        [front + 15, 2, y],
      ],
      s * (end - 3)
    );

    if (s < 0 && !jet && !d.winglets) {
      const [, v, a] = stations[2];
      b.use(grey).cylinder(
        [s * end * 0.82, v, a + 3],
        [s * end * 0.82, v - 4, a - 18],
        1.4
      );
    }
  }
}

function engines(b: AirframeBuilder, d: Visitor) {
  const { family: f, width: w } = d;
  // Accessory tubes and the pitot use a coarser circle than the intake.
  b.sides = b.close
    ? d.shape === "jet"
      ? 32
      : 20
    : b.medium
      ? 14
      : b.far
        ? 5
        : 8;

  if (f === "trainerJet") {
    for (const s of [-1, 1])
      b.use(grey).shell(
        [
          [305, 24, 0, 34],
          [365, 35, 0, 38],
          [646, 6, 5],
        ],
        s * 61
      );

    for (const s of [-1, 1])
      b.use(dark).shell(
        [
          [303, 20, 0, 29],
          [311, 22, 0, 31],
        ],
        s * 61
      );
    b.use(dark).shell([
      [997, 15, 8],
      [1000, 15, 8],
    ]);

    return;
  }

  if (d.shape === "jet") {
    const aft = f === "business";
    const r = aft ? 33 : b.id === "B789" ? 31 : 34;
    const y = aft ? 41 : -46;
    const start = aft ? 606 : b.id === "B789" ? 320 : 286;

    for (const s of [-1, 1]) {
      const x = s * (aft ? w + 38 : (d.span * 155) / d.length);

      if (aft)
        b.use(white).loft(
          [
            [0, 28, 589, 764],
            [x, 40, 651, 736],
          ].map(([dx, v, a, c]) => [
            [dx, v, a],
            [dx, v + 8, a + 26],
            [dx, v + 4, c],
            [dx, v - 4, a + 23],
          ])
        );
      else
        b.use(grey).slab(
          [
            [x, -20, start + 21],
            [x, -10, 410],
            [x, -15, 468],
            [x, -37, start + 58],
          ],
          [s * 9, 0, 0]
        );

      // An open intake with a rolled lip, recessed fan and separate core.
      const section: Section[] = [
        [start, r * 0.88, y],
        [start + 3, r * 0.95, y],
        [start + 13, r, y],
        [start + 56, r * 0.99, y],
        [start + 95, r * 0.9, y],
        [start + 120, r * 0.74, y],
      ];

      if (b.medium) {
        const loop = (z: number, radius: number): Vec[] =>
          Array.from({ length: b.sides }, (_, i) => {
            const angle = ((i + 0.5) * 2 * Math.PI) / b.sides;

            return [
              x + Math.cos(angle) * radius,
              y + Math.sin(angle) * radius,
              z,
            ];
          });

        b.smooth(() =>
          b.use(white).loft(
            section.map(([z, r]) => loop(z, r)),
            { caps: false }
          )
        );

        if (b.close) {
          // Two narrow circumferential seams on the nacelle.
          for (const [dz, radius] of [
            [14, 1.007],
            [57, 0.995],
          ]) {
            b.use(grey).loft(
              [
                loop(start + dz, r * radius),
                loop(start + dz + 1.5, r * radius),
              ],
              { caps: false }
            );
          }

          if (b.id === "B789") {
            const edge = loop(start + 120, r * 0.74);
            const tips = loop(start + 130, r * 0.694);

            for (let i = 0; i < b.sides; i += 2) {
              b.use(white).triangle(
                [x, y, start + 121],
                edge[i],
                edge[(i + 2) % b.sides],
                tips[i + 1]
              );
            }
          }
        }

        const throat = loop(start + 18, r * 0.78);
        const lip = loop(start, r * 0.88);
        const inner = loop(start + 2, r * 0.8);

        for (let i = 0; i < b.sides; i++) {
          const j = (i + 1) % b.sides;

          const inside: Vec = [
            x + r * 1.2 * Math.cos(((i + 1) * 2 * Math.PI) / b.sides),
            y + r * 1.2 * Math.sin(((i + 1) * 2 * Math.PI) / b.sides),
            start + 12,
          ];

          b.use(grey).quad(inside, lip[i], lip[j], inner[j], inner[i]);
          b.use(alloy).quad(inside, inner[i], inner[j], throat[j], throat[i]);
        }

        b.use(dark).polygon([x, y, start + 24], throat);

        if (b.close) {
          const blades = 24;

          const point = (i: number, k: number): Vec => [
            x + r * k * Math.cos((i * 2 * Math.PI) / blades),
            y + r * k * Math.sin((i * 2 * Math.PI) / blades),
            start + 16,
          ];

          for (let i = 0; i < blades; i++)
            b.use(0x555555).quad(
              [x, y, start + 24],
              point(i, 0.15),
              point(i + 0.65, 0.15),
              point(i + 1.8, 0.765),
              point(i + 1.2, 0.765)
            );
        }

        b.use(grey).shell(
          [
            [start + 6, 1, y],
            [start + 12, r * 0.17, y],
            [start + 18, r * 0.22, y],
          ],
          x
        );
        b.use(alloy).shell(
          [
            [start + 110, r * 0.69, y],
            [start + 121, r * 0.75, y],
            [start + 132, r * 0.53, y],
            [start + 148, r * 0.42, y],
          ],
          x
        );
        b.use(dark).shell(
          [
            [start + 148, r * 0.4, y],
            [start + 149, r * 0.4, y],
          ],
          x
        );
      } else {
        b.use(white).shell(section, x);
        b.use(dark).shell(
          [
            [start - 1, r * 0.81, y],
            [start + 1, r * 0.81, y],
          ],
          x
        );
      }
    }

    if (d.engines === 3) {
      b.use(white).shell([
        [761, 34, 84],
        [844, 38, 84],
        [989, 26, 52],
      ]);
      b.use(dark).shell([
        [760, 28, 84],
        [762, 28, 84],
      ]);
    }

    return;
  }

  if (!d.rotors.length) return;

  for (const [dx, dy, dz] of d.rotors[0].hubs) {
    const x = dx * 1000,
      y = dy * 1000,
      z = 500 + dz * 1000;

    const r = d.engines === 1 ? 18 : d.engines === 4 ? 12 : 17;

    if (f === "boat") {
      b.use(grey).shell([
        [305, 8, y],
        [329, 30, y, 24],
        [404, 48, y, 28],
        [459, 43, y, 26],
        [z - 7, 18, y],
      ]);
    } else if (x) {
      const width = d.engines === 4 ? 23 : f === "commuter" ? 34 : 44;
      b.use(white).shell(
        [
          [z + 5, width * 0.67, y],
          [z + 17, width * 0.93, y],
          [z + 34, width, y],
          [378, width, y],
          [465, width * 0.82, y],
          [533, 4, y + 4],
        ],
        x
      );

      if (b.close) {
        b.use(0xb2b2b2).shell(
          [
            [z + 36, width + 0.4, y],
            [z + 38, width + 0.4, y],
          ],
          x
        );

        for (const u of [-1, 1])
          b.use(alloy).cylinder(
            [x + u * width * 0.66, y - width * 0.3, z + 66],
            [x + u * width * 0.88, y - width * 0.69, z + 104],
            width * 0.12
          );
      }

      if (d.high)
        b.use(grey).shell(
          [
            [z + 41, 5, y],
            [365, width * 0.72, w * 0.83, width * 0.9],
            [457, 11, w * 0.91, 10],
          ],
          x
        );

      if (b.medium) {
        // Intake below the spinner, with a rounded rim.
        b.use(grey).shell(
          [
            [z + 3, width * 0.46, y - width * 0.58, 7],
            [z + 12, width * 0.56, y - width * 0.56, 10],
            [z + 34, width * 0.48, y - width * 0.56, 8],
          ],
          x
        );
        b.use(dark).shell(
          [
            [z + 2, width * 0.39, y - width * 0.58, 5],
            [z + 7, width * 0.43, y - width * 0.58, 6],
          ],
          x
        );
      }
    }

    b.use(alloy).shell(
      f === "boat"
        ? [
            [z - 3, r, y],
            [z + 24, 2, y],
          ]
        : [
            [x ? z - 29 : 0, 1, y],
            [z - 12, r * 0.79, y],
            [z + 9, r, y],
          ],
      x
    );
  }
}

function undercarriage(b: AirframeBuilder, d: Visitor, p: Profile) {
  const [station, track, nose, r] = p.gear;

  if (d.family === "glider") {
    wheel(b, 0, station, r, false, [0, -12, station]);

    return;
  }

  const big = d.family === "transport" || d.family === "airliner";
  const z = d.tailwheel ? Math.min(station, 226) : station;

  for (const s of [-1, 1]) {
    if (big) {
      for (const offset of [-16, 16])
        wheels(b, s * track, z + offset, -32, r, s * track);
      continue;
    }

    const top: Vec =
      d.family === "commuter"
        ? [s * track, -26, z - 27]
        : [s * d.width * 0.63, -28, z - 26];

    wheel(b, s * track, z, b.id === "SSTL" ? 54 : r, !!d.spats, top);

    if (d.family === "biplane" && b.medium)
      b.use(alloy).cylinder(
        [s * 29, -36, 357],
        [s * track, -1000 * d.ride + r, z],
        3
      );
  }

  if (b.medium && d.family === "biplane") {
    const axleY = -1000 * d.ride + r;
    b.use(alloy).cylinder([-track, axleY, z], [track, axleY, z], 4);
  }

  if (d.tailwheel) wheel(b, 0, 925, 12, false, [0, 9, 889], -22);
  else if (big) wheels(b, 0, nose, -28, r * 0.82, 0);
  else wheel(b, 0, nose, r * 0.83, !!d.spats, [0, -26, nose + 4]);
}

// Conventional tail rotors, landing skids and wheel gear. The small
// shrouded fans have a clear bore around the separate moving blades.
function helicopter(b: AirframeBuilder, d: Visitor, down: boolean) {
  const [main, tail] = d.rotors;
  const w = d.width;
  const [hx, hy, hz] = tail.hubs[0].map((n) => n * 1000);
  const mast = main.hubs[0][1] * 1000;
  const compact = b.id === "H500" || b.id === "H269" || b.id === "G2CA";
  const bk = b.id === "BK17";
  const end = compact ? 400 : d.retracts || bk ? 586 : 490;
  const cabinEnd = end * 0.77;
  // BK117's pronounced chin, low sill and diagonal clamshell aft doors.
  cabin(
    b,
    [
      [0, 5, -28, 7],
      [10, w * 0.31, -26, 18],
      [34, w * 0.63, -21, 32],
      [75, w * 0.86, -13, 49],
      [119, w * 0.96, 1, 67],
      [155, w, 5, bk ? 80 : w * 0.92],
      [end * 0.5, w, 5, bk ? 81 : w * 0.96],
      [end * 0.67, w * 0.96, 5, w * 0.9],
      [cabinEnd, w * 0.83, 13, w * 0.77],
      [end * 0.91, w * 0.55, 42, w * 0.48],
      [end, w * 0.32, 59, w * 0.26],
    ],
    compact ? 0.93 : bk ? 0.58 : 0.72
  );
  b.sides = b.close ? 20 : b.medium ? 12 : b.far ? 5 : 8;
  const duct = hx === 0;
  const y = hy;
  const hub = 500 + main.hubs[0][2] * 1000;
  const z = hz + 500;
  const boom = b.id === "H269" || b.id === "R44" ? 10 : 24;
  const boomEnd = bk ? 930 : duct ? 828 : z;
  b.use(white).shell([
    [cabinEnd, boom * 1.3, 39],
    [end, boom, 59],
    [end + 81, boom * 0.84, bk ? 61 : 54],
    [boomEnd, 12, bk ? 60 : y],
  ]);
  b.use(white).shell([
    [hub - 166, 4, w * 0.74, 5],
    [hub - 94, w * 0.57, w * 0.89, w * 0.39],
    [hub + 18, w * 0.7, w * 1.06, w * 0.44],
    [end * 0.84, w * 0.51, w * 0.96, w * 0.31],
    [end + 32, 6, 64, 9],
  ]);

  for (const s of [-1, 1]) {
    const dx = s * w * 0.48;
    b.use(grey).shell(
      [
        [hub - 43, 10, w * 1.16, 10],
        [hub - 18, 20, w * 1.16, 21],
        [hub + 71, 23, w * 1.13, 22],
        [end * 0.91, 14, 87, 14],
      ],
      dx
    );

    if (b.medium) {
      b.use(dark).shell(
        [
          [hub - 44, 9, w * 1.16],
          [hub - 33, 13, w * 1.16],
        ],
        dx
      );
      b.use(alloy).shell(
        [
          [end * 0.84, 12, 90],
          [end * 0.94, 14, 87],
        ],
        dx
      );
      b.use(dark).shell(
        [
          [end * 0.94, 12, 87],
          [end * 0.94 + 2, 12, 87],
        ],
        dx
      );
    }

    if (b.close)
      for (let i = 0; i < 6; i++)
        b.use(alloy).cylinder(
          [dx + s * 19, 90, hub + 4 + i * 8],
          [dx + s * 20, 109, hub + 10 + i * 8],
          1.7
        );
  }

  b.use(alloy).cylinder([0, w * 0.85, hub], [0, mast, hub], 7);
  b.cylinder([0, mast - 12, hub], [0, mast, hub], 17);

  if (b.close) {
    b.sides = 8;

    for (let i = 0; i < main.blades; i++) {
      const a = (i * 2 * Math.PI) / main.blades;
      b.use(grey).cylinder(
        [0, mast - 32, hub],
        [Math.cos(a) * 28, mast - 4, hub + Math.sin(a) * 28],
        3
      );
    }
  }

  if (bk) {
    fin(
      b,
      [
        [859, 52],
        [967, 170],
        [1000, 166],
        [995, 132],
        [927, 49],
      ],
      16
    );
    b.use(alloy).cylinder([0, y, z], [hx, y, z], 10);
  } else if (!duct) {
    fin(
      b,
      [
        [822, y - 9],
        [942, y + 99],
        [1000, y + 105],
        [959, y - 82],
        [922, y - 79],
      ],
      13
    );
    b.use(alloy).cylinder([0, y, z], [hx, y, z], 10);
  } else {
    const r = tail.radius * 1000 + 2;
    const n = b.close ? 36 : b.medium ? 20 : 12;

    const rings = Array.from({ length: n + 1 }, (_, i): Vec[] => {
      const a = (i * 2 * Math.PI) / n;

      const point = (x: number, radius: number): Vec => [
        x,
        y + Math.sin(a) * radius,
        z + Math.cos(a) * radius,
      ];

      return [point(-17, r), point(17, r), point(12, 95), point(-12, 95)];
    });

    b.use(white).loft(rings, { caps: false });
    fin(
      b,
      [
        [833, 104],
        [908, 210],
        [982, 205],
        [948, 108],
      ],
      14
    );
  }

  if (b.id === "H500") {
    flyingSurface(
      b,
      [
        [0, 181, 917, 998, 10],
        [121, 181, 921, 991, 6],
      ],
      white
    );
  } else
    flyingSurface(
      b,
      [
        [0, bk ? 68 : 52, bk ? 794 : 717, bk ? 853 : 807, 11],
        [121, bk ? 69 : 52, bk ? 797 : 736, bk ? 852 : 806, 5],
      ],
      white
    );

  if (b.id === "BK17")
    for (const x of [-116, 116])
      fin(
        b,
        [
          [766, 121],
          [805, 121],
          [908, 20],
          [864, 20],
        ],
        8,
        x
      );

  if (b.far) return;

  if (d.retracts) {
    if (down) {
      wheels(b, 0, 112, -41, 22, 0, true);

      for (const s of [-1, 1]) wheels(b, s * 92, 423, -42, 25, s * 56, true);
    }
  } else {
    const skid = -1000 * d.ride + 5;

    for (const side of [-1, 1]) {
      const x = side * (w + 19);
      const start = bk ? 143 : 89;
      b.use(alloy).cylinder(
        [x, skid, start],
        [x, skid, bk ? 439 : end + 41],
        5
      );
      b.cylinder([x, skid, start], [x, skid + 3, start - 20], 5);
      b.cylinder([x, skid + 3, start - 20], [x, skid + 15, start - 36], 5);

      if (b.close && bk) {
        b.use(grey).cylinder([x, skid + 3, 184], [x, skid + 3, 387], 2.7);
        b.use(alloy).cylinder([side * 58, -63, 209], [x, -94, 209], 3);
        b.cylinder([side * 58, -63, 323], [x, -94, 323], 3);
        b.cylinder([x, -94, 203], [x, -94, 332], 4);
        b.cylinder([side * 85, 62, 227], [side * 85, 62, 410], 2);
      }

      for (const station of bk ? [182, 386] : [162, end * 0.8])
        b.cylinder([x, skid, station], [x * 0.48, -w * 0.47, station - 15], 6);
    }
  }

  if (b.close) {
    b.use(alloy).cylinder([0, mast - 27, hub], [0, mast - 7, hub], 12);
    b.cylinder([0, -w * 0.74, 164], [0, -w - 26, 147], 1.5);
  }
}

export function visitingAircraft(
  b: AirframeBuilder,
  id: VisitorId,
  down: boolean
) {
  const d = visitors[id];

  if (d.family === "rotor") return helicopter(b, d, down);
  const profile = profiles[d.family];
  fuselage(b, d, profile);
  wing(b, d);
  empennage(b, d, profile);
  engines(b, d);

  if (!b.far && (down || !d.retracts)) undercarriage(b, d, profile);

  if (!b.close) return;
  b.sides = 8;

  if (
    [
      "commuter",
      "utility",
      "high",
      "low",
      "airliner",
      "business",
      "transport",
    ].includes(d.family)
  ) {
    const [z, , y] =
      profile.body.find((row) => row[0] > 297) ?? profile.body[5];

    b.use(alloy).cylinder([0, y - 3, z], [0, y + 16, z + 8], 1.6);
  }

  if (d.engines === 1 && d.rotors.length && d.family !== "boat") {
    for (const s of [-1, 1]) {
      const x = s * d.width * 0.45;
      b.use(alloy).cylinder([x, -24, 110], [x, -61, 133], 4);

      if (!d.radial)
        b.use(dark).shell(
          [
            [44, 9, 4, 5],
            [57, 13, 4, 8],
          ],
          x
        );
    }
  }
}
