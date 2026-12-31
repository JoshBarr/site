import type { Vec } from "../../../../src/components/scene/models/builder";
import { boards, verge } from "./chapelParts";
import type { Span } from "./elevation";
import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 16 Kelburn Parade: a pale house under a dark roof that comes to a point,
// with a room set across its northern corner upstairs. Its front is built out
// to the street under a broad low gable with two rows of leaded lights.
//
// All of it is modelled. Its plan, its roofs and the windows of its front and
// its back are off the council's survey of 2022. The aerial photo of 2025 shows
// it the same.
//
// Guessed: the door, which is in the shadows where the front is built out, and
// the lower windows under the corner room. The walls by its neighbours are too
// close to be seen, so they're all but blank.

const PAINTS = {
  wall: 0x9e9e9e,
  joint: 0x7e7e7e,
  trim: 0xc6c6c6,
  roof: 0x5e5e5e,
  rib: 0x545454,
  cap: 0x6c6c6c,
  ribs: 0.8,
};

const LOW = -2.2;
const APEX: Vec = [0.5, 1.95, 9];

/** Where the ridge of the corner room runs into the roof. */
const MEET: Vec = [4.71, -2.48, 7.3];

function roofs({ slope, cap, gutter, hip }: House) {
  const [w, e, n, s, eave] = [-5.45, 6.45, -4.3, 7.9, 6.6];
  slope([w, n, eave], [3.95, n, eave], MEET, APEX);
  slope(MEET, [e, -1.55, eave], [e, s, eave], APEX);
  slope([e, s, eave], [w, s, eave], APEX);
  slope([w, s, eave], [w, n, eave], APEX);
  cap(APEX, MEET);

  for (const [east, south] of [
    [e, s],
    [w, s],
    [w, n],
  ])
    cap(APEX, [east, south, eave]);

  gutter([3.9, n], [w, n], eave);
  gutter([w, n], [w, s], eave);
  gutter([w, s], [e, s], eave);
  gutter([e, s], [e, 7.4], eave);
  gutter([e, -0.9], [e, -1.6], eave);

  // The front's low gable, with steeper skirts down its sides.
  const out = 8.6;
  slope(
    [out, 2.75, 7.9],
    [3.2, 2.75, 7.9],
    [5.95, -0.1, 6.8],
    [out, -0.1, 6.8]
  );
  slope([out, 2.75, 7.9], [3.2, 2.75, 7.9], [5.95, 5.7, 6.8], [out, 5.7, 6.8]);
  slope(
    [out, -0.1, 6.8],
    [5.95, -0.1, 6.8],
    [5.95, -1.25, 5.65],
    [out, -1.25, 5.65]
  );
  slope([out, 5.7, 6.8], [5.95, 5.7, 6.8], [5.95, 7.4, 5.3], [out, 7.4, 5.3]);
  cap([out, 2.75, 7.9], [3.2, 2.75, 7.9]);

  hip({
    east: [-9.4, -5.1],
    south: [-4.1, 2.3],
    eave: 3.3,
    ridge: [
      [-7.25, -2],
      [-7.25, 0.2],
    ],
    top: 4.15,
  });
}

function street({ b, front, south, north, wall, window, door, steps }: House) {
  const e = front(8.25);

  // Along the edge of its roof, from the uphill side.
  const edge: Span[] = [
    [-7.4, 5.3],
    [-5.7, 6.8],
    [-2.75, 7.9],
    [0.1, 6.8],
    [1.25, 5.65],
  ];

  const left = { u: [-5.35, -2.65], y: [5.1, 6.5] } as const;
  const right = { u: [-2.42, 0.02], y: [5.1, 6.5] } as const;
  const parlour = { u: [-5.8, -2.7], y: [1.8, 3.45] } as const;
  const square = { u: [-2.1, -1.65], y: [2.1, 2.5] } as const;
  const narrow = { u: [-1.1, -0.62], y: [1.5, 3.35] } as const;

  b.use(PAINTS.wall);
  e.face(
    [
      [-7.1, LOW, 0],
      [1, LOW, 0],
      [1, 5.8, 0],
      [0.1, 6.72, 0],
      [-2.75, 7.82, 0],
      [-5.7, 6.72, 0],
      [-7.1, 5.5, 0],
    ],
    [0, 0, 1]
  );
  boards(
    e,
    [-0.2, 7.5],
    (y): Span =>
      y < 5.5
        ? [-7.1, 1]
        : y < 6.7
          ? [-7.1 + (y - 5.5) * 1.13, 1 - Math.max(y - 5.8, 0)]
          : [-2.75 - (7.8 - y) * 2.6, -2.75 + (7.8 - y) * 2.6],
    {
      paint: PAINTS.joint,
      every: 0.26,
      skip: [left, right, parlour, square, narrow],
    }
  );

  for (const hole of [left, right])
    window(e, hole, { lights: 4, rails: [6.05], wide: 0.08 });

  window(e, parlour, { lights: 4, rails: [3] });
  window(e, square);
  window(e, narrow, { rails: [2.4] });

  b.use(PAINTS.trim);
  verge(e, edge, 0.18, 0.38, 0.28);

  for (const u of [-7.1, 0.87])
    e.block([u, u + 0.13], [LOW, 5.4], 0.035, 0, "upright");

  // Upstairs stands out a little over a moulding.
  e.block([-7.1, 1], [4.2, 4.36], 0.1, 0);

  const uphill = south(7.1);
  const lights = { u: [6.4, 7.85], y: [2.35, 3.85] } as const;
  wall(uphill, [6.05, 8.25], [LOW, 5.45], { holes: [lights] });
  window(uphill, lights, { lights: 3, rails: [3.45] });

  const downhill = north(-1);
  wall(downhill, [-8.25, -6.05], [LOW, 5.78]);
  door(downhill, [-7.6, -6.7], [0.35, 2.4], { light: 0.9 });
  steps(downhill, [-7.7, -6.6], [LOW, 0.35], [0, 1.5], 5, 0x808080);
}

/** The corner, cut off at an angle, and the room upstairs that stands over it. */
function corner({ between, wall, window, oriel }: House) {
  const e = between([6.05, -1.5], [3.85, -3.95]);

  const pair = [
    { u: [0.5, 1.15], y: [1.3, 3.3] },
    { u: [2.05, 2.7], y: [1.3, 3.3] },
  ] as const;

  wall(e, [0, e.length], [LOW, 4], { holes: pair });

  for (const pane of pair) window(e, pane, { rails: [2.55] });

  oriel(
    [
      [6.05, -1.55],
      [6.95, -2.7],
      [4.9, -4.95],
      [3.8, -4],
    ],
    {
      foot: 3.85,
      sill: 4.95,
      head: 6.5,
      eave: 6.67,
      top: 7.3,
      back: 1.95,
      rails: [6.05],
    }
  );
}

function sides({ b, front, north, south, back, wall, window }: House) {
  wall(front(6.05), [-7.5, 1.5], [LOW, 6.68], { every: 0.4 });

  const by14 = north(-3.95);
  wall(by14, [-3.85, 5.15], [LOW, 6.7], { every: 0.4 });
  window(by14, { u: [0.1, 0.75], y: [5.2, 6] }, { slim: true });
  wall(south(7.5), [-5.15, 6.05], [LOW, 6.7], { every: 0.52 });

  const e = back(-5.15);

  const panes = [
    { u: [-1.55, -0.75], y: [5.25, 6.4] },
    { u: [1.25, 1.95], y: [5.45, 6.4] },
    { u: [6.1, 6.75], y: [5.25, 6.4] },
  ] as const;

  const pair = { u: [4.4, 5.95], y: [2.1, 3.7] } as const;
  wall(e, [-3.95, 7.5], [LOW, 6.7], { holes: [...panes, pair], every: 0.36 });

  for (const pane of panes) window(e, pane, { rails: [5.85] });

  window(e, pair, { lights: 2, rails: [2.9] });
  window(e, { u: [2.4, 3.15], y: [2.15, 3.3] }, { rails: [2.75] });

  // A box for the flues over the lean-to, and a pipe.
  b.use(PAINTS.trim);
  e.block([-3.2, -2.1], [3.4, 6.1], 0.5, 0);
  e.block([0.85, 0.95], [3.4, 6.5], 0.12, 0.02, "upright");

  const lean = back(-9.05);
  const three = { u: [-1.6, 1], y: [2.2, 3.05] } as const;
  wall(lean, [-3.75, 1.95], [LOW, 3.4], { holes: [three], every: 0.36 });
  window(lean, three, { lights: 3 });
  wall(north(-3.75), [5.15, 9.05], [LOW, 3.4], { every: 0.4 });
  wall(south(1.95), [-9.05, -5.15], [LOW, 3.4], { every: 0.4 });
}

export const kelburnParade16: Civic = {
  id: "kelburn-parade-16",
  name: "16 Kelburn Parade",
  osm: 650814788,
  site: [1748079.7, 5427838.5, 83.1],
  instead: "building",

  create() {
    const made = house(-24.06, PAINTS);

    for (const part of [roofs, street, corner, sides]) part(made);

    return made.finish();
  },
};
