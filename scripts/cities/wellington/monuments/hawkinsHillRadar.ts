import { IcosahedronGeometry } from "three/webgpu";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { finished, Spot, type Level } from "./forms";
import type { Monument } from "./types";

// The air traffic radar on Hawkins Hill: a white dome on a drum, among
// concrete walls that end in tall fins.
//
// The dome's size and place are from the council's lidar, and the terrace, the
// walls and the panels' size from its aerial photo of 2025. The fins, the
// walls' tops and the dark gap under the dome are from Tony Wills' photo from
// the road (Wikimedia Commons, 2007) and one in fog on Kiwiblog (2009). The
// flat building beside it is the council's, and isn't here.
//
// The fins' heights are worked out from that one photo, so they could be a
// metre out, and how the panels meet is a regular pattern, not the real one.
//
// x is east and z south of a spot between the dome and the helipad.

/** The dome's middle, and how big it is. */
const DOME: Vec = [5, 9.2, -15];
const RADIUS = 6.4;

/** Where the drum leaves off and the dome begins. */
const RIM = 5.35;

const WHITE = 0xc4c4c4;
const SEAM = 0xacacac;
const DRUM = 0xc0c0c0;
const GAP = 0x3e3e3e;
const TERRACE = 0xa4a4a4;
const CONCRETE = 0x707070;
const STEEL = 0x8a8a8a;

function dome(s: Spot) {
  const [x, y, z] = DOME;
  const from = Math.asin((RIM - y) / RADIUS);
  const rows = 14;
  s.use(WHITE);
  s.turned(
    Array.from({ length: rows + 1 }, (_, i): Level => {
      const angle = from + ((Math.PI / 2 - from) * i) / rows;

      return [
        y + Math.sin(angle) * RADIUS,
        Math.max(Math.cos(angle) * RADIUS, 0.02),
        undefined,
        x,
        z,
      ];
    }),
    36
  );
  seams(s);

  s.use(DRUM).turned(
    [
      [-0.4, 5.7, 5.7, x, z],
      [4.45, 5.7, 5.7, x, z],
    ],
    32
  );
  s.use(GAP).turned(
    [
      [4.4, 5.15, 5.15, x, z],
      [RIM + 0.05, 5.15, 5.15, x, z],
    ],
    32
  );

  // A cap on top, with its rod.
  s.use(STEEL).turned(
    [
      [y + RADIUS - 0.05, 0.34, 0.34, x, z],
      [y + RADIUS + 0.22, 0.3, 0.3, x, z],
    ],
    10
  );
  s.bar([x, y + RADIUS, z], [x, y + RADIUS + 2.3, z], 0.04, 4);
}

/** The joints between its panels, which are six-sided but for a few. */
function seams(s: Spot) {
  const [x, y, z] = DOME;
  const faces = new IcosahedronGeometry(1, 3).getAttribute("position");
  const edges = new Map<string, Vec>();
  s.use(SEAM);

  for (let i = 0; i < faces.count; i += 3) {
    const corners = [i, i + 1, i + 2].map((k): Vec => [
      faces.getX(k),
      faces.getY(k),
      faces.getZ(k),
    ]);

    const centre: Vec = [0, 0, 0];

    for (const corner of corners)
      for (const k of [0, 1, 2]) centre[k] += corner[k] / 3;

    const scale = 1 / Math.hypot(...centre);
    const here: Vec = [centre[0] * scale, centre[1] * scale, centre[2] * scale];

    // Two triangles share each edge: a seam joins their middles.
    corners.forEach((p, k) => {
      const q = corners[(k + 1) % 3];
      const key = [0, 1, 2].map((n) => Math.round((p[n] + q[n]) * 1000)).join();
      const there = edges.get(key);

      if (!there) {
        edges.set(key, here);

        return;
      }

      seam(here, there);
    });
  }

  function seam(p: Vec, q: Vec) {
    const lowest = (RIM - y) / RADIUS;

    if (Math.min(p[1], q[1]) < lowest) return;
    const out = RADIUS + 0.012;

    const across: Vec = [
      p[1] * q[2] - p[2] * q[1],
      p[2] * q[0] - p[0] * q[2],
      p[0] * q[1] - p[1] * q[0],
    ];

    const half = 0.035 / Math.hypot(...across);

    const place = (at: Vec, side: number) =>
      s.at([
        x + at[0] * out + across[0] * side * half,
        y + at[1] * out + across[1] * side * half,
        z + at[2] * out + across[2] * side * half,
      ]);

    s.b.quad(s.at(DOME), place(p, -1), place(q, -1), place(q, 1), place(p, 1));
  }
}

type Corner = readonly [x: number, z: number, top: number];

/** A wall along some corners, each with how high its top is there. */
function wall(s: Spot, corners: readonly Corner[], foot: number, thick = 0.4) {
  for (let i = 1; i < corners.length; i++) {
    const [[x0, z0, y0], [x1, z1, y1]] = [corners[i - 1], corners[i]];
    const k = thick / 2 / Math.hypot(x1 - x0, z1 - z0);
    const [u, v] = [(z0 - z1) * k, (x1 - x0) * k];

    s.slab(
      [
        [x0 - u, foot, z0 - v],
        [x1 - u, foot, z1 - v],
        [x1 - u, y1, z1 - v],
        [x0 - u, y0, z0 - v],
      ],
      [u * 2, 0, v * 2]
    );
  }
}

export const hawkinsHillRadar: Monument = {
  id: "hawkinsHillRadar",
  name: "Hawkins Hill radar dome",
  site: [1744396, 5423172.6, 490.63],
  // The council's own lump of it.
  gone: [
    {
      outline: [
        [-2.4, -23.2],
        [13.8, -23.2],
        [13.8, -7.0],
        [-2.4, -7.0],
      ],
      high: 18.8,
    },
  ],
  far: true,
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b);
    dome(s);

    // The square terrace the drum stands on.
    s.use(TERRACE).loft(
      [-0.8, 0.3].map((y) => [
        [9.5, y, -24.4],
        [-4.1, y, -19.4],
        [1.7, y, -6.4],
        [14.8, y, -10.6],
      ])
    );
    s.use(STEEL).bar([3.4, 3.2, -9.5], [2, 3.2, -6.2], 0.28, 4);

    s.use(CONCRETE);

    // Along the road on the west, up to the fin where it bends.
    wall(
      s,
      [
        [5.5, -39, 2.2],
        [-9.5, -22.5, 2.8],
        [-18, -7, 2.6],
        [-20.9, 2, 2.4],
      ],
      -9
    );
    wall(
      s,
      [
        [-20.9, 2, 2.4],
        [-23.2, 9.4, 7.4],
      ],
      -9,
      0.5
    );
    wall(
      s,
      [
        [-23.2, 9.4, 0.6],
        [-21.5, 24.5, 0.2],
      ],
      -9
    );

    // Down the east side, and round the helipad to the taller fin.
    wall(
      s,
      [
        [23, -22, 2.4],
        [8.5, 8, 5.2],
        [10, 21.4, 4.4],
      ],
      -9
    );
    wall(
      s,
      [
        [10, 21.4, 2.6],
        [-3.5, 27.9, 2.9],
        [-13.5, 32.6, 8.2],
      ],
      -9,
      0.5
    );

    return finished(b);
  },
};
