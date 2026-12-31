import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { rod } from "./majesticCentre";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Hugh Mackenzie Building, Victoria University: lecture theatres in the
// shape of a fan, behind the Murphy and von Zedlitz Buildings, in ribbed pale
// concrete with a low foyer at the point of it.
//
// The council's block is kept, with its three wedges of roof. The ribs down
// its walls and how far apart they are, the bands of windows on the foyer,
// and what's on the roofs, white skylights, ducts and vents, were measured
// off the council's aerial photos (2022 and 2025). There's no photo of the
// outside from the ground: bush hides it from the west and north, and the two
// towers from the street.
//
// Guessed: the foyer's storeys on the courtyard, and its doors.

const RIB = 0x969696;
const EDGE = 0xb0b0b0;
const PALE = 0xa8a8a8;
const DUCT = 0x848484;
const BRICK = 0x646464;
const GLASS = 0x343434;
const FRAME = 0x707070;

const wallOf = (b: ModelBuilder, from: Place, to: Place) =>
  new Elevation(b, from, to);

const lerp = ([a, c]: Span, t: number) => a + (c - a) * t;

/** Ribs up a wall, whose foot and top may slope from one end to the other. */
function ribs(
  b: ModelBuilder,
  from: Place,
  to: Place,
  foot: Span,
  top: Span,
  every = 1.08
) {
  const wall = wallOf(b, from, to);
  const n = Math.max(1, Math.round(wall.length / every));
  b.use(RIB);

  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = Math.min(Math.max(wall.length * t, 0.1), wall.length - 0.1);

    wall.block(
      [u - 0.1, u + 0.1],
      [lerp(foot, t), lerp(top, t) + 0.05],
      0.17,
      -0.02,
      "upright"
    );
  }

  b.use(EDGE);

  rod(
    b,
    wall.at([-0.05, top[0] + 0.05, 0.02]),
    wall.at([wall.length + 0.05, top[1] + 0.05, 0.02]),
    0.13
  );
}

function fan(b: ModelBuilder) {
  // To the east it stands over the foyer, and then goes down to the drive.
  ribs(b, [4.3, 10.6], [9.65, -1.5], [12, 12], [14.35, 15.35]);
  ribs(b, [9.65, -1.5], [11.4, -5.4], [-3, -3], [15.35, 15.72]);
  ribs(b, [11.4, -5.4], [3.8, -7.8], [-3, 0.5], [15.72, 15.8]);
  ribs(b, [3.8, -7.8], [1.75, -7.95], [0.5, 2], [15.8, 15.8]);
  ribs(b, [1.7, -7.9], [0.8, -11.3], [2, 3], [15.75, 15.05], 1.15);
  ribs(b, [0.75, -11.3], [-2, -10.4], [3, 4], [15.05, 15.05], 0.95);
  ribs(b, [-2, -10.4], [-2.5, -8.2], [4, 4], [15.05, 15.75], 1.1);
  ribs(b, [-2.5, -8.2], [-5.3, -8.4], [4, 6], [15.85, 15.9]);
  ribs(b, [-5.3, -8.45], [-13.4, -6.25], [6, 9], [15.9, 15.8]);
  ribs(b, [-13.5, -7.4], [-19, -5.3], [8.5, 11.5], [14.9, 14.9]);
  ribs(b, [-19, -5.3], [-16.7, 0.6], [11.5, 11], [14.9, 14.9]);
  ribs(b, [-13.8, 4.8], [-11.3, 11.3], [8.5, 7], [14.3, 14.3]);

  // The two raised strips between its wedges run on as gutters at the edge.
  b.use(FRAME);

  for (const [x, z, y] of [
    [-5.1, -8.35, 16.75],
    [3.6, -7.75, 16.65],
  ])
    b.box([x - 0.2, y - 1.6, z - 0.2], [x + 1.3, y, z + 0.25]);
}

/** A wall of dark windows in bands, with pale edges to its floors. */
function banded(
  b: ModelBuilder,
  from: Place,
  to: Place,
  foot: number,
  floors: number[],
  seed: number
) {
  const wall = wallOf(b, from, to);
  const long = wall.length;

  b.use(PALE);
  wall.block([-0.04, long + 0.04], [10.75, 12.2], 0.12, -0.1);
  let top = 10.75;

  floors.forEach((floor, i) => {
    const rooms = Math.max(1, Math.round(long / 3.6));

    for (let k = 0; k < rooms; k++) {
      const lit = roll(seed * 101 + i * 17 + k * 5) < 0.35;
      b.use(GLASS, lit ? 0x747474 : 0x0a0a0a);

      patch(
        wall,
        [(long * k) / rooms, (long * (k + 1)) / rooms],
        [floor + 0.95, top],
        0.03
      );
    }

    b.use(FRAME);
    const bars = Math.max(1, Math.round(long / 1.2));

    for (let k = 0; k <= bars; k++) {
      const u = Math.min(Math.max((long * k) / bars, 0.04), long - 0.04);
      patch(wall, [u - 0.035, u + 0.035], [floor + 0.95, top], 0.045);
    }

    b.use(PALE);
    wall.block([-0.02, long + 0.02], [floor + 0.8, floor + 0.97], 0.14, 0.02);
    wall.block([-0.02, long + 0.02], [floor - 0.05, floor + 0.35], 0.12, 0.02);
    b.use(0x787878);
    patch(wall, [0, long], [floor + 0.35, floor + 0.8], 0.04);
    top = floor - 0.05;
  });

  b.use(BRICK);
  patch(wall, [0, long], [foot, top], 0.04);

  return { wall, top };
}

function foyer(b: ModelBuilder) {
  // The north end looks over the drive, and the rest on the courtyard.
  banded(b, [16.9, 1.6], [9.7, -1.6], -4.5, [7.5, 4.3, 1.1], 1);
  banded(b, [10.4, 12.2], [14.7, 2.4], 2.4, [7.5, 4.3], 2);
  banded(b, [13.6, 13.6], [10.4, 12.2], 2.4, [7.5], 3);

  const { wall, top } = banded(b, [9.3, 23.3], [13.6, 13.6], 2.4, [7.5], 4);

  // The way in from the courtyard, under a flat hood.
  b.use(GLASS, 0x8c8c8c);
  patch(wall, [3.4, 7.8], [2.6, 5.6], 0.07);
  b.use(FRAME);

  for (let i = 0; i <= 5; i++) {
    const u = 3.4 + (4.4 * i) / 5;
    patch(wall, [u - 0.05, u + 0.05], [2.6, 5.6], 0.09);
  }

  patch(wall, [3.4, 7.8], [4.75, 4.83], 0.095);
  b.use(PALE);
  wall.block([2.9, 8.3], [5.65, 5.95], 1.5, 0.02);
  b.use(GLASS, 0x4c4c4c);
  patch(wall, [0.7, 2.4], [3.6, 5.6], 0.07);
  patch(wall, [8.8, 10], [3.6, top - 1], 0.07);
}

/** On the foyer's flat roof, and down the west side of the fan. */
function roofs(b: ModelBuilder) {
  const box = ([x0, x1]: Span, [z0, z1]: Span, [y0, y1]: Span) =>
    b.box([x0, y0, z0], [x1, y1, z1]);

  // Skylights run out from the tower's foot to the edge, which is on a slant.
  const edge = (x: number) => 15.1 + ((x + 9.1) * 8.2) / 18.4;

  b.use(0xb8b8b8);

  for (const x of [-4, -2.6, -1.2, 0.5, 2])
    box([x - 0.2, x + 0.2], [13.5, edge(x) - 0.4], [11.6, 12.2]);

  box([-0.4, 7.8], [13.5, 13.95], [11.6, 12.3]);

  for (const z of [14, 16.4]) box([4, 7.8], [z, z + 0.4], [11.6, 12.35]);

  for (const x of [4, 7.4]) box([x, x + 0.4], [14.4, 16.4], [11.6, 12.35]);

  b.use(DUCT);
  box([8.4, 9.3], [19.8, 20.7], [11.6, 12.5]);
  box([9.6, 10.3], [20.3, 21.1], [11.6, 12.4]);
  box([10.8, 11.6], [3, 6.2], [11.6, 12.4]);
  box([9.4, 11.4], [8.6, 9.6], [11.6, 12.5]);

  for (const [x0, x1, z, y] of [
    [-12.6, -9.3, 2, 14.6],
    [-13, -9.4, 4.3, 14.6],
    [-12.2, -8.9, 6.1, 14.6],
    [-11.6, -7.4, 9.4, 13.8],
  ])
    box([x0, x1], [z - 0.55, z + 0.55], [y, y + 0.9]);

  box([-13.1, -12.3], [-1, 1.2], [14.7, 15.8]);

  // The small tower at the point of the fan, with its two vents.
  const corners: Place[] = [
    [-3.55, 9.95],
    [-3.1, 13.25],
    [-0.25, 13.25],
    [0.2, 9.95],
  ];

  b.use(EDGE);

  corners.forEach(([x, z], i) => {
    const [p, q] = corners[(i + 1) % 4];
    rod(b, [x, 18.75, z], [p, 18.75, q], 0.12);
  });

  b.use(DUCT);

  for (const z of [10.95, 12.25]) {
    const foot: Vec = [-1.65, 18.2, z];
    b.cylinder(foot, [foot[0], 19.35, z], 0.42);
  }

  // Pale edges round the foyer's roof and the west wing's.
  b.use(EDGE);

  for (const [y, line] of [
    [
      12.15,
      [
        [-9.1, 15.1],
        [9.3, 23.3],
        [13.6, 13.6],
        [10.4, 12.2],
        [14.7, 2.4],
      ],
    ],
    [
      14.95,
      [
        [-16.7, 0.6],
        [-15, 0],
      ],
    ],
  ] satisfies [number, Place[]][])
    for (let i = 1; i < line.length; i++) {
      const [[x, z], [p, q]] = [line[i - 1], line[i]];
      rod(b, [x, y, z], [p, y, q], 0.14);
    }
}

function build() {
  const b = new ModelBuilder();

  fan(b);
  foyer(b);
  roofs(b);

  return { solid: b.build() };
}

export const hughMackenzie: Civic = {
  id: "hugh-mackenzie",
  name: "Hugh Mackenzie Building",
  osm: 179080382,
  site: [1748023, 5427775.2, 89.6],
  create: build,
};
