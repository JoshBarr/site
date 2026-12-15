import {
  Box3,
  BoxGeometry,
  type Frustum,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Vector3,
  type Material,
} from "three/webgpu";
import { send } from "../upload";
import { ModelBuilder, type Vec } from "../models/builder";
import {
  DIVING_INLET,
  TE_PAPA_OPENING,
  WAITANGI_CROSSINGS,
  type Plan,
} from "./wharfPlan";
import { PONTOON_FREEBOARD } from "../vessels/marinaGeometry";
import { VERTICAL_SCALE } from "../terrain/scale";

// Plan coordinates are metres east and north of WATERFRONT_ORIGIN. Traced
// against Wellington City’s 2025 LINZ orthophotos (BQ31_1000_1936, 2036,
// 2037, 2136, 2137 and 2138). The DEM includes the land under the wharves, but
// rounds their edges away. Keep the coping just outside that slope.
// Heights are estimates, fitted to the drawn terrain and WCC bridge decks.
type Point = [...Plan, height: number];

const TIMBER = 0x636363;
const IRON = 0x343434;
const PILE = 0x434343;
const CONCRETE = 0x727272;
const PAINT = 0xdcdcdc;

function span([x, y]: Plan, [u, v]: Plan) {
  const length = Math.hypot(u - x, v - y);

  const e = (u - x) / length,
    n = (v - y) / length;

  // Along the line, to its right, and up.
  const at = (along: number, across: number, height: number): Point => [
    x + e * along + n * across,
    y + n * along - e * across,
    height,
  ];

  return { length, at };
}

interface Member {
  matrix: Matrix4;
  colour: number;
  glow: number;
  limit: number;
}

class Wharf {
  readonly members: Member[] = [];

  beam(
    a: Point,
    b: Point,
    width: number,
    depth: number,
    colour: number,
    glow = 0
  ) {
    const axis = new Vector3(b[0] - a[0], b[2] - a[2], a[1] - b[1]);
    const side = new Vector3(-axis.z, 0, axis.x);

    if (!side.lengthSq()) side.set(0, 0, 1);
    const up = new Vector3().crossVectors(side, axis).setLength(depth);
    const matrix = new Matrix4().makeBasis(axis, up, side.setLength(width));
    matrix.setPosition(
      (a[0] + b[0]) / 2,
      (a[2] + b[2]) / 2,
      -(a[1] + b[1]) / 2
    );

    // Metres per screen pixel at which a member ceases to read.
    // Keep continuous runs and lamp heads longer than individual rungs.
    const size = Math.max(width, depth);
    let limit = 3;

    if (glow) limit = 0.65;
    else if (size < 0.08) limit = 0.12;
    else if (size < 0.15) limit = 0.25;
    else if (Math.min(width, depth) < 0.25) limit = 0.65;
    else if (size < 0.55 && axis.lengthSq() < 100) limit = 1;

    this.members.push({ matrix, colour, glow, limit });
  }

  post([e, n, y]: Point, top: number, width: number, colour: number, glow = 0) {
    this.beam([e, n, y], [e, n, top], width, width, colour, glow);
  }

  rail(a: Point, b: Point, truss = false) {
    const { length, at } = span([a[0], a[1]], [b[0], b[1]]);
    const count = Math.ceil(length / 2.8);

    const point = (i: number, h: number) =>
      at((length * i) / count, 0, a[2] + ((b[2] - a[2]) * i) / count + h);

    for (const h of [0.36, 1.1])
      this.beam(point(0, h), point(count, h), 0.09, 0.09, IRON);

    for (let i = 0; i <= count; i++) {
      this.post(point(i, -0.12), point(i, 1.1)[2], 0.11, IRON);

      if (truss && i < count) {
        this.beam(point(i, 0), point(i + 1, 1.1), 0.09, 0.09, IRON);
        this.beam(point(i, 1.1), point(i + 1, 0), 0.09, 0.09, IRON);
      }
    }
  }

  ladder({ at }: ReturnType<typeof span>, x: number, h: number) {
    for (const d of [-0.37, 0.37])
      this.post(at(x + d, -0.47, -1), h + 0.3, 0.075, PAINT);

    for (let y = h - 0.1; y > -0.8; y -= 0.36)
      this.beam(
        at(x - 0.37, -0.47, y),
        at(x + 0.37, -0.47, y),
        0.065,
        0.065,
        PAINT
      );
  }

  // The water is on the left looking along each edge. A recessed dark
  // backing hides the beach slope between the piles at low water.
  quay(path: Plan[], height: number, apron = 5, lamps = false) {
    const h = height * VERTICAL_SCALE;

    for (let i = 1; i < path.length; i++) {
      const edge = span(path[i - 1], path[i]);
      const { length, at } = edge;

      const run = (
        offset: number,
        y: number,
        w: number,
        d: number,
        c: number
      ) => this.beam(at(0, offset, y), at(length, offset, y), w, d, c);

      run(1.5, (h - 2.6) / 2, 1.8, h + 1.4, 0x313131);
      run(apron / 2, h - 0.31, apron, 0.62, CONCRETE);
      run(0.1, h - 0.76, 0.45, 0.44, TIMBER);
      run(0.42, h - 1.18, 0.35, 0.4, PILE);
      run(1.24, h + 0.012, 0.12, 0.035, 0x494949);
      run(0.23, h + 0.07, 0.35, 0.16, 0xa4a4a4);
      const bays = Math.max(1, Math.round(length / 4.2));

      // Approximate spacing on long edges. Centre each ladder between
      // two piles, away from the corners and the mooring fittings.
      const ladders = Math.round(length / 105);

      for (let j = 0; j < ladders; j++) {
        const bay = Math.round(((j + 0.5) * bays) / ladders);
        this.ladder(edge, (bay * length) / bays, h);
      }

      for (let j = 0; j < bays; j++) {
        const x = ((j + 0.5) * length) / bays;
        const fender = j % 4 === 0;
        this.post(
          at(x, 0, -2),
          h - (fender ? 0.05 : 0.69),
          fender ? 0.52 : 0.38,
          PILE
        );

        if (fender) {
          this.post(at(x, 0.72, h), h + 0.55, 0.44, IRON);
          this.beam(
            at(x - 0.47, 0.72, h + 0.51),
            at(x + 0.47, 0.72, h + 0.51),
            0.49,
            0.18,
            0xbebebe
          );
        }

        if (lamps && j % 7 === 3) {
          this.post(at(x, apron - 1, h - 0.5), h + 6.2, 0.18, IRON);
          this.beam(
            at(x, apron - 1, h + 6.2),
            at(x, apron - 2.5, h + 6.2),
            0.23,
            0.18,
            IRON
          );
          this.post(at(x, apron - 2.4, h + 5.85), h + 6.14, 0.45, PAINT, 3);
        }
      }
    }
  }

  walkway(
    a: Plan,
    b: Plan,
    start: number,
    end: number,
    width: number,
    rails = true
  ) {
    const { length, at } = span(a, b);
    this.beam(
      at(0, 0, start - 0.2),
      at(length, 0, end - 0.2),
      width,
      0.4,
      TIMBER
    );

    for (const sign of [-1, 1]) {
      const edge = sign * (width / 2 - 0.1);
      this.beam(
        at(0, edge, start - 0.32),
        at(length, edge, end - 0.32),
        0.24,
        0.49,
        IRON
      );

      if (rails) this.rail(at(0, edge, start), at(length, edge, end));
    }
  }
}

function boxInstances(boxes: Member[], material: Material) {
  const geometry = new BoxGeometry();

  const lamp = new InstancedBufferAttribute(
    Float32Array.from(boxes, (b) => b.glow),
    1
  );

  geometry.setAttribute("lamp", lamp);
  const mesh = new InstancedMesh(geometry, material, boxes.length);
  const paint = new Color();
  boxes.forEach(({ matrix, colour }, i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, paint.setHex(colour));
  });
  mesh.computeBoundingSphere();
  mesh.computeBoundingBox();

  return { mesh, lamp };
}

function station(w: Wharf) {
  // CentrePort, then the three long fingers off Waterloo Quay.
  w.quay(
    [
      [268, 650],
      [309, 418],
      [264, 411],
      [229, 611],
    ],
    2.42,
    7
  );
  // The long lane markings on the ferry wharf, and the hatched apron on the
  // next wharf. Keep the strips just proud of the concrete.
  const ferry = span([249, 632], [286.5, 415]);
  w.beam(ferry.at(0, 0, 2.55), ferry.at(218, 0, 2.55), 33, 0.42, 0x626262);

  for (let lane = -4; lane <= 4; lane++) {
    w.beam(
      ferry.at(0, lane * 3.45, 2.78),
      ferry.at(104, lane * 3.45, 2.78),
      0.15,
      0.04,
      0xa3a3a3
    );

    for (let i = 2; i < 104; i += 6)
      w.beam(
        ferry.at(i, lane * 3.45 + 1, 2.79),
        ferry.at(i + 2, lane * 3.45 + 1, 2.79),
        0.15,
        0.04,
        0x999999
      );
  }

  const tug = span([182, 362], [158, 510]);
  w.beam(tug.at(0, 0, 2.63), tug.at(149, 0, 2.63), 23, 0.4, 0x626262);

  for (let i = 9; i < 139; i += 5) {
    w.beam(tug.at(i, -11, 2.85), tug.at(i + 5, -1, 2.85), 0.17, 0.04, 0x979797);
  }

  w.quay(
    [
      [229, 611],
      [204, 607],
      [161, 575],
      [197, 364],
      [166, 360],
      [140, 510],
      [122, 507],
      [105, 442],
    ],
    2.48,
    6,
    true
  );
  w.quay(
    [
      [105, 442],
      [124, 334],
      [99, 330],
      [80, 441],
    ],
    2.25,
    5
  );
  w.quay(
    [
      [80, 441],
      [42, 434],
      [48, 379],
      [36, 377],
      [30, 423],
      [10, 402],
    ],
    2.28,
    4
  );
  w.quay(
    [
      [10, 402],
      [16, 333],
      [5, 332],
      [-1, 396],
    ],
    2.13,
    4
  );
  // The narrow footbridge between the quay and the promenade past Shed 21.
  w.walkway([12.4, 335], [16.1, 300], 2.45, 2.55, 3.8);
  w.quay(
    [
      [19, 300],
      [-21, 192],
      [-12, 192],
    ],
    2.24,
    5,
    true
  );

  for (const n of [257, 239]) {
    const x = 19 + (n - 300) * 0.37;
    w.walkway([x - 1, n], [x + 9, n - 3.7], 2.6, 2.6, 3);
    w.post([x + 8, n - 3.3, -2], 2.55, 0.55, PILE);
  }
}

// The three white fabric bays at the entrance to Queens Wharf. Pull the
// corners up to the masts and let the unsupported perimeter bow inwards.
const sails = span([-74, 91], [-41, 94.4]);

function canopyPoint(u: number, v: number): Point {
  const sag = Math.sin(Math.PI * v);
  const scallop = Math.sin(3 * Math.PI * u) ** 2;

  return sails.at(
    u * sails.length + (1 - 2 * u) * 3 * sag,
    (v - 0.5) * (21 - 3 * scallop),
    12.4 - 2.2 * sag - 1.6 * scallop
  );
}

export function createCanopy() {
  const fabric = new ModelBuilder();
  fabric.use(PAINT);

  const corner = (i: number, j: number): Vec => {
    const [e, n, h] = canopyPoint(i / 24, j / 10);

    return [e, h, -n];
  };

  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 10; j++) {
      const a = corner(i, j);
      fabric.quad(
        [a[0], 0, a[2]],
        a,
        corner(i + 1, j),
        corner(i + 1, j + 1),
        corner(i, j + 1)
      );
    }

  return fabric.build();
}

function queens(w: Wharf) {
  for (let i = 0; i <= 3; i++)
    for (const j of [0, 1]) {
      const [x, n, y] = canopyPoint(i / 3, j);
      w.post([x, n, 1.5], y + 0.5, 0.29, PAINT);
      w.beam(
        [x, n, y],
        sails.at((i * sails.length) / 3, (j - 0.5) * 26, 3),
        0.08,
        0.08,
        IRON
      );
    }

  // Outer T, the two basins either side of the stem, and the ferry landing.
  w.quay(
    [
      [33, 120],
      [24, 219],
      [27, 222],
      [62, 225],
      [65, 222],
      [88, 1],
      [57, -3],
      [48, 89],
    ],
    2.38,
    5,
    true
  );
  w.quay(
    [
      [48, 89],
      [8, 85],
      [19, -30],
      [-2, -32],
      [-16, -48],
    ],
    2.35,
    4.5
  );
  w.quay(
    [
      [-12, 192],
      [0, 114],
      [6, 114],
      [4, 132],
      [32, 135],
    ],
    2.37,
    4
  );
  w.walkway([12, 86], [13, 78], 2.68, 1.55, 4, false);

  for (const n of [151, 185, 219]) {
    const x = n > 200 ? -12 : -12 + (192 - n) * 0.15;
    w.walkway([x - 3, n], [x + 3, n + 0.5], 2.65, 1.2, 2.4);
    w.walkway([x + 4, n - 8], [x + 2.3, n + 8], 1.2, 1.2, 2.6, false);

    for (const end of [-7, 7])
      w.post([x + 3.2 - end * 0.1, n + end, -2], 3.25, 0.45, PILE);
  }

  // Frank Kitts Park seawall and the cantilever overlooking the harbour.
  w.quay(
    [
      [-16, -48],
      [17, -234],
      [18, -249],
      [11, -256],
      [-7, -256],
    ],
    2.62,
    5,
    true
  );
  w.walkway([-15, -78], [7, -88], 2.88, 3.08, 5);

  for (const end of [-1, 1]) w.post([4, -86 + end * 1.6, -2], 2.85, 0.55, PILE);
}

function lagoon(w: Wharf) {
  // Split paths at the lagoon mouth. Match the WCC landings, keeping
  // the timber walk on the harbour side lower than the inner arch.
  const { at, length } = span([9.55, -245.95], [48.4, -289.75]);

  const stations = [
    [0, 3, 3],
    [8, 3.6, 3.85],
    [28, 3.95, 5.1],
    [49, 3.8, 4.35],
    [length, 3.65, 3.65],
  ];

  for (let i = 1; i < stations.length; i++) {
    const [a, h, k] = stations[i - 1],
      [b, u, v] = stations[i];

    for (const [side, start, end] of [
      [-2, h, u],
      [2, k, v],
    ]) {
      w.beam(
        at(a, side, start - 0.16),
        at(b, side, end - 0.16),
        4,
        0.32,
        TIMBER
      );
      w.rail(at(a, side * 1.94, start), at(b, side * 1.94, end), true);
      w.beam(
        at(a, side * 2, start - 0.45),
        at(b, side * 2, end - 0.45),
        0.24,
        0.86,
        IRON
      );
    }

    w.beam(at(a, 0, k + 0.37), at(b, 0, v + 0.37), 0.18, 1.45, 0x787878);
    // The fascia follows the upper path to close the step between decks.
    w.beam(at(a, 0, k - 0.64), at(b, 0, v - 0.64), 0.23, 1.3, PILE);
    w.beam(at(a, 0, k + 1.14), at(b, 0, v + 1.14), 0.2, 0.12, IRON);
  }

  for (const d of [10, 46]) {
    for (const side of [-3, 3]) w.post(at(d, side, -2), 3.35, 0.66, PILE);
    w.beam(at(d, -4, 3.21), at(d, 4, 3.21), 0.9, 0.78, IRON);
  }

  for (const d of [12, 30, 46]) {
    w.post(at(d, 0, 4), 9.6, 0.16, IRON);
    w.beam(at(d, 0, 9.5), at(d, -1.75, 9.5), 0.18, 0.18, IRON);
    w.post(at(d, -1.65, 9.25), 9.45, 0.34, PAINT, 2);
  }

  w.walkway([21, -283], [56, -279.6], 1.55, 1.55, 2.35, false);

  for (const e of [35, 54]) w.post([e, -285 + e * 0.1, -2], 2.2, 0.6, PILE);

  // Terraced rowing landings, and the steps along the north of the lagoon.
  for (let i = 0; i < 6; i++) {
    const y = 0.45 + i * 0.4;
    w.beam([1 + i, -302, y - 0.4], [4 + i, -344, y - 0.4], 1.04, 0.8, TIMBER);
    w.beam([4 + i, -344, y - 0.4], [-4 + i, -361, y - 0.4], 1.1, 0.8, TIMBER);
    w.beam(
      [-62, -260 + i, y - 0.4],
      [0, -254 + i, y - 0.4],
      1.04,
      0.8,
      CONCRETE
    );
  }

  // High-level crossing from the park. The WCC model carries its deck.
  // Broad timber rail and stanchions along the City to Sea overlook.
  w.rail([-67, -313, 8.58], [-64, -337, 8.58]);

  for (let i = 0; i <= 8; i++) {
    const e = -67 + 0.375 * i,
      n = -313 - i * 3;

    w.post([e, n, 8.4], 10.2 + 0.3 * Math.cos(i), 0.42, TIMBER);
  }

  w.beam([-67, -313, 9.78], [-64, -337, 9.78], 0.37, 0.31, TIMBER);

  for (const side of [-1, 1]) {
    w.rail(
      [-101, -251.5 + side * 1.45, 8.15],
      [-62, -242.3 + side * 1.45, 8.15],
      true
    );
  }
}

const deck = 3.62;
const landing = span([107.6, -468.55], [128.5, -466.2]);
const westHead = 3.65;
const eastHead = 19.25;

const lagoonRim: Plan[] = [
  [238.7, -442],
  [238.1, -435.6],
  [243, -435.1],
  [243.2, -436.6],
  [258.6, -434.9],
  [258.4, -433.4],
  [288.2, -430.2],
  [293, -436.2],
  [286.1, -441.6],
];

// Suspended apron around the tidal opening. Reach past the filtered DEM
// on all sides and tuck the outside edge into the surrounding plaza.
export function createTePapaDeck() {
  const wharf = new ModelBuilder();

  const outer: Plan[] = [
    [97, -441],
    [140, -459],
    [128, -486],
    [100, -474],
  ];

  const corner = ([e, n]: Plan, y: number): Vec => [e, y, -n];

  // The museum's sloping concrete base flares out into the water.
  wharf.use(0x606060).slab(
    [
      [248.4, 5.95, 465.4],
      [283.6, 5.95, 438.6],
      [282.3, 1.85, 435.8],
      [247, 1.85, 461.8],
    ],
    [0, -3.9, 0]
  );

  // Carry the paving out to the rail over the cut in the terrain.
  const plazaEdge: Plan[] = [
    [235, -442],
    [234, -432],
    [243, -431.5],
    [258.4, -429.8],
    [290, -426.4],
    [298, -436.4],
    [288.4, -444.6],
  ];

  const rim = lagoonRim.filter((_, i) => i !== 3 && i !== 4);

  for (let i = 1; i < rim.length; i++) {
    const top = i === 3 ? 2.7 : 3.33;
    wharf
      .use(0x696969)
      .slab(
        [
          corner(rim[i - 1], top),
          corner(rim[i], top),
          corner(plazaEdge[i], 3.18),
          corner(plazaEdge[i - 1], 3.18),
        ],
        [0, -0.48, 0]
      );
  }

  const ring = TE_PAPA_OPENING;

  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    wharf
      .use(0x6f6f6f)
      .slab(
        [
          corner(ring[i], deck),
          corner(ring[j], deck),
          corner(outer[j], 2.98),
          corner(outer[i], 2.98),
        ],
        [0, -0.48, 0]
      );
  }

  // Continue the three quays of the dive pool into the plaza. The first
  // edge is open water under the footbridge.
  const plaza: Plan[] = [
    [79, -436],
    [99, -433],
    [101, -476],
    [80, -473],
  ];

  const apron = 3.1 * VERTICAL_SCALE - 0.04;

  for (let i = 1; i < DIVING_INLET.length; i++) {
    const j = (i + 1) % DIVING_INLET.length;
    wharf
      .use(0x6f6f6f)
      .slab(
        [
          corner(DIVING_INLET[i], apron),
          corner(DIVING_INLET[j], apron),
          corner(plaza[j], 2.98),
          corner(plaza[i], 2.98),
        ],
        [0, -0.48, 0]
      );
  }

  // Cut-off piles in the water and the taller guides either side of
  // the floating pontoon. Several lean out of true.
  function pile([e, n]: Point, h: number, lean = 0) {
    wharf.use(PILE).cylinder([e + lean, -3.2, -n], [e, h, -n], 0.2);
    wharf.use(0xaaaaaa).cylinder([e, h, -n], [e, h + 0.09, -n], 0.22);
  }

  for (const [e, n, h, lean] of [
    [108.6, -457.6, 1.25, 0],
    [110.6, -460, 1.1, 0.8],
    [113.1, -460.7, 1.42, 0],
    [110.2, -463.9, 1.32, 0],
    [113.5, -462.7, 0.85, 0],
    [116.3, -462.9, 1.24, -0.45],
    [120.1, -462, 1.1, 0],
    [121.2, -471.7, 0.96, 0],
  ])
    pile([e, n, 0], h, lean);
  pile(landing.at(3.1, -1.53, 0), 1.53);

  for (const d of [6.7, 9.6, 13, 15.8]) {
    for (const s of [-1, 1])
      pile(landing.at(d, s * 1.53, 0), d === 9.6 ? 1.14 : 1.53);
  }

  return wharf.build();
}

function tePapa(w: Wharf) {
  w.beam(
    landing.at(6.7, 1.53, 1.09),
    landing.at(15.8, 1.53, 1.09),
    0.18,
    0.21,
    TIMBER
  );
  const ring = TE_PAPA_OPENING;

  for (let i = 0; i < ring.length; i++) {
    const { length, at } = span(ring[i], ring[(i + 1) % ring.length]);
    // The inside face is open beneath the edge beam.
    w.beam(
      at(0, -0.16, deck - 0.32),
      at(length, -0.16, deck - 0.32),
      0.36,
      0.7,
      0xaaaaaa
    );
    const bays = Math.round(length / 3.8);

    for (let j = 0; j < bays; j++) {
      const d = ((j + 0.5) * length) / bays;
      w.beam(
        at(d, -2.8, deck - 0.68),
        at(d, 0, deck - 0.68),
        0.5,
        0.45,
        CONCRETE
      );
      w.post(at(d, -0.4, -3.2), deck - 0.72, 0.48, PILE);
      w.post(at(d, -0.4, deck - 1.32), deck - 0.74, 0.62, CONCRETE);
    }

    // Slatted bench seats along the plaza side.
    if (i === 0)
      for (const d of [0.5, 4.3, 8.2, 12.2, 16.1, 20.2]) {
        for (const offset of [-2, -1.76, -1.52])
          w.beam(
            at(d - 1.1, offset, deck + 0.43),
            at(d + 1.1, offset, deck + 0.43),
            0.21,
            0.12,
            TIMBER
          );

        for (const foot of [d - 0.82, d + 0.82])
          w.post(at(foot, -1.76, deck - 0.18), deck + 0.38, 0.28, IRON);
      }
  }

  for (const [a, b] of [
    [-0.3, westHead],
    [eastHead, 21.9],
  ]) {
    w.beam(
      landing.at(a, 0, deck - 0.13),
      landing.at(b, 0, deck - 0.13),
      2.38,
      0.26,
      CONCRETE
    );

    for (const side of [-1.03, 1.03]) {
      for (const d of [a, b])
        w.post(landing.at(d, side, deck), deck + 1.04, 0.075, PAINT);

      for (const h of [0.48, 1.04])
        w.beam(
          landing.at(a, side, deck + h),
          landing.at(b, side, deck + h),
          0.065,
          0.065,
          PAINT
        );
    }
  }
}

// The OSM pontoon in Marinas floats between the two flights. Scale their
// drop about the fixed upper landings as the harbour level changes.
export function createTePapaStairs(material: Material) {
  const w = new Wharf();
  const drop = deck - PONTOON_FREEBOARD;

  for (const [start, end] of [
    [westHead, 6.65],
    [eastHead, 15.95],
  ]) {
    const count = 14;

    const point = (t: number, side: number, h = 0) =>
      landing.at(start + (end - start) * t, side, h - drop * t);

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const h = -0.04 - drop / (2 * count);
      w.beam(
        point(t, -1.02, h),
        point(t, 1.02, h),
        Math.abs(end - start) / count + 0.03,
        0.08,
        0x989898
      );
    }

    for (const side of [-1.03, 1.03]) {
      w.beam(point(0, side, -0.13), point(1, side, -0.13), 0.14, 0.24, IRON);

      for (const h of [0.48, 1.04])
        w.beam(point(0, side, h), point(1, side, h), 0.065, 0.065, PAINT);

      for (const t of [0, 1 / 3, 2 / 3, 1])
        w.post(point(t, side, -0.15), point(t, side, 1.04)[2], 0.065, PAINT);
    }
  }

  const { mesh } = boxInstances(w.members, material);
  mesh.position.y = deck;

  return {
    mesh,
    setTide: (level: number) => {
      mesh.scale.y = (drop - level) / drop;
    },
  };
}

function tePapaLagoon(w: Wharf) {
  // WCC's roof and soffit put the glazed link 4.4 m above the water.
  // Run the ends just inside the two wings, including the rounded pavilion.
  const { length, at } = span([239.7, -453.5], [249.5, -465.1]);
  w.beam(at(0, 0, 6.95), at(length, 0, 6.95), 2.85, 0.34, CONCRETE);
  w.beam(at(0, 0, 8.44), at(length, 0, 8.44), 2.58, 2.66, 0x414141);
  w.beam(at(0, 0, 9.9), at(length, 0, 9.9), 3.1, 0.28, 0x999999);

  for (const side of [-1, 1]) {
    const frame = (d: number, h: number) => at(d, side * 1.4, h);

    for (const h of [7.1, 8.8, 9.68])
      w.beam(frame(0, h), frame(length, h), 0.17, 0.13, PAINT);

    for (let i = 1; i < 12; i++)
      w.post(frame((i * length) / 12, 7.1), 9.7, 0.09, 0xaaaaaa);

    w.beam(frame(length - 0.6, 9.7), frame(length - 4, 7.1), 0.16, 0.16, PAINT);
    w.beam(frame(length - 1, 4.4), frame(4, 6.85), 0.21, 0.21, 0x929292);
  }

  // Stepped windows around the pavilion at the garden end of the link.
  // Follow the facets of the WCC walls, rising with the stair inside.
  const windows: [Plan, Plan, number][] = [
    [[242.4, -451.5], [244.3, -450.1], 6.1],
    [[244.3, -450.3], [245.9, -449], 6.9],
    [[245.9, -449], [245.1, -448.3], 6.9],
    [[245.1, -447.3], [246.7, -447.4], 8.4],
    [[246.7, -447.4], [246.6, -445.4], 8.4],
    [[246.6, -445.4], [245, -445.7], 8.4],
    [[243.8, -444.5], [243.8, -442.9], 10.2],
  ];

  for (const [a, b, h] of windows) {
    w.beam([...a, h - 0.9], [...b, h - 0.9], 0.22, 1.8, 0x424242);
    w.beam([...a, h], [...b, h], 0.32, 0.12, 0xaaaaaa);

    for (const end of [a, b]) w.post([...end, h - 1.8], h, 0.16, PAINT);
  }

  // The promenade has a stepped recess overlooking the lagoon. The
  // retaining wall and rail turn back into the plaza at the eastern end.
  const edge = lagoonRim;

  for (let i = 1; i < edge.length; i++) {
    const a = edge[i - 1],
      b = edge[i];

    const top = i === 4 ? 2.78 : 3.34;
    w.beam([...a, top - 0.8], [...b, top - 0.8], 0.5, 1.6, CONCRETE);

    if (i !== 4) w.rail([...a, top], [...b, top]);
  }

  const terrace = span(edge[3], edge[4]);

  for (let i = 0; i < 5; i++) {
    const point = (d: number) => terrace.at(d, -0.48 * i, 2.61 + 0.15 * i);
    w.beam(point(0), point(terrace.length), 0.52, 0.34, 0x898989);
  }

  // Shallow steps into the inner end of the pond beside the amphitheatre.
  const steps = span([195.4, -475.3], [201.6, -486.6]);

  for (let i = 0; i < 6; i++) {
    const point = (d: number) => steps.at(d, 0.54 * i, 2.18 + 0.16 * i);
    w.beam(point(0), point(steps.length), 0.56, 0.28, 0x959595);
  }
}

function taranaki(w: Wharf) {
  tePapa(w);
  tePapaLagoon(w);
  w.quay(
    [
      [47, -286],
      [64, -284],
      [67, -287],
      [79, -436],
      [86.6, -435.5],
    ],
    3.13,
    8,
    true
  );
  w.quay(
    [
      [92.5, -433],
      [310, -410],
      [314, -420],
      [333, -418],
      [345, -541],
    ],
    3.14,
    6,
    true
  );
  const [west, east, backEast, backWest] = DIVING_INLET;
  w.quay([backEast, east], 3.1, 2.5);
  w.quay([west, backWest], 3.1, 2.5);
  w.quay([backWest, backEast], 3.1);
  // Keep a way out on each side of the swimming area.
  w.ladder(span(backEast, east), 21, 3.1 * VERTICAL_SCALE);
  w.ladder(span(west, backWest), 23.5, 3.1 * VERTICAL_SCALE);
  w.walkway([82, -440.5], [98, -439], 3.65, 3.65, 3.4, false);
  w.rail([82, -439, 3.65], [98, -437.5, 3.65], true);
  w.rail([82, -442, 3.65], [98, -440.5, 3.65], true);

  // Beyond the roofed structure, the stair starts on the west quay
  // about 3.5 m from the end wall. Both ledges fan out over the water.
  const pile: Plan = [backWest[0], backWest[1] + 3.5];
  w.post([...pile, -2], 9.1, 0.65, PILE);

  const stair = (i: number, r: number, h = 0): Point => {
    const angle = Math.PI / 2 - (i * Math.PI) / 12;

    return [
      pile[0] + Math.cos(angle) * r,
      pile[1] + Math.sin(angle) * r,
      3.65 + i * 0.22 + h,
    ];
  };

  for (let i = 0; i < 24; i++) {
    w.beam(stair(i, 0.2), stair(i, 1.55), 0.45, 0.1, IRON);
    w.beam(stair(i, 1.55, 1.05), stair(i + 1, 1.55, 1.05), 0.065, 0.065, IRON);
    w.beam(stair(i, 1.55), stair(i + 1, 1.55, 1.05), 0.065, 0.065, IRON);
    w.beam(stair(i, 1.55, 1.05), stair(i + 1, 1.55), 0.065, 0.065, IRON);
  }

  for (const i of [12, 24]) {
    const [x, n, y] = stair(i, 1.2);
    const { at, length } = span([x, n], [x + 3.1, n + (i === 12 ? -1 : 1)]);
    w.beam([x, n, y], at(length, 0, y), 1.45, 0.14, IRON);
    w.beam([...pile, y - 1.3], at(length, 0, y - 0.06), 0.095, 0.095, IRON);

    for (const s of [-0.65, 0.65]) w.rail(at(0, s, y), at(length, s, y), true);
  }
}

// Waitangi Stream. The seaward deck has open, braced steel sides and
// a second truss along the narrower walk on the park side.
function waitangi(w: Wharf) {
  WAITANGI_CROSSINGS.forEach(({ from, to, height, width }, i) => {
    const { at, length } = span(from, to);
    w.walkway(from, to, height, height, width, false);
    const half = width / 2 - 0.1;

    for (const side of [-half, half]) {
      for (const d of [1, 6, length - 12, length - 1]) {
        w.post(at(d, side * 0.84, -1), height - 0.26, 0.48, PILE);
      }

      if (i === 1) continue;
      const top = height + 1.26;
      w.beam(at(0, side, top), at(length, side, top), 0.14, 0.12, IRON);
      w.beam(
        at(0, side, height + 0.12),
        at(length, side, height + 0.12),
        0.11,
        0.12,
        IRON
      );

      for (let j = 0; j < 16; j++) {
        const a = (j * length) / 16,
          b = ((j + 1) * length) / 16;

        w.post(at(a, side, height), top, 0.1, IRON);
        w.beam(at(a, side, height), at(b, side, top), 0.075, 0.095, IRON);

        for (let k = 1; k < 12; k++)
          w.post(
            at(a + ((b - a) * k) / 12, side, height + 0.12),
            top,
            0.035,
            IRON
          );
      }

      w.post(at(length, side, height), top, 0.1, IRON);
    }

    // Plank joints and transverse bearers.
    for (let j = 0.4; j < length; j += 0.4)
      w.beam(
        at(j, -half, height + 0.006),
        at(j, half, height + 0.006),
        0.023,
        0.016,
        PILE
      );

    for (let j = 1; j < length; j += 3)
      w.beam(
        at(j, -half, height - 0.46),
        at(j, half, height - 0.46),
        0.22,
        0.25,
        IRON
      );

    if (i === 0)
      w.rail(at(6, 1.65, height), at(length - 12, 1.65, height), true);
  });

  // Paired lanterns and the upturned fins along the Te Papa promenade.
  for (let i = 0; i < 14; i++) {
    const e = 332.9 + 1.22 * i,
      n = -494 - 12.16 * i;

    w.post([e, n, 1.8], 10.8, 0.18, IRON);

    for (const sign of [-1, 1]) {
      w.beam([e, n, 8.4], [e + sign * 0.72, n, 8.4], 0.16, 0.14, IRON);
      w.beam(
        [e + sign * 0.37, n, 8.37],
        [e + sign * 0.86, n, 8.37],
        0.42,
        0.28,
        PILE
      );
      w.beam(
        [e + sign * 0.37, n, 8.22],
        [e + sign * 0.86, n, 8.22],
        0.4,
        0.05,
        PAINT,
        2
      );
      w.beam([e, n, 9.61], [e + sign * 1.13, n, 9.92], 0.32, 0.094, IRON);
    }
  }

  // Retaining edges of the wetland and marina walk.
  const banks: [Plan, Plan][] = [
    [
      [345, -556],
      [354, -644],
    ],
    [
      [369, -555],
      [374, -605],
    ],
    [
      [374, -605],
      [379, -653],
    ],
    [
      [381, -553],
      [392, -659],
    ],
  ];

  for (const [a, b] of banks) {
    w.beam([...a, 2.06], [...b, 1.97], 0.32, 1.86, CONCRETE);
  }

  w.quay(
    [
      [381, -544],
      [435, -538],
      [481, -545],
      [522, -550],
    ],
    3.02,
    5
  );
}

function clyde(w: Wharf) {
  w.quay(
    [
      [505, -305],
      [536, -302],
      [565, -565],
    ],
    3.06,
    4,
    true
  );
  w.quay(
    [
      [526, -530],
      [501, -306],
    ],
    2.96,
    3
  );

  // Five gangways from Clyde Quay Wharf to the Chaffers pontoons.
  for (const [x, n] of [
    [501, -313],
    [506, -347],
    [511, -394.5],
    [517, -449.4],
    [523, -512.6],
  ]) {
    w.walkway([x + 2, n], [x - 10, n - 1], 3.5, 0.64, 1.9);
  }

  w.quay(
    [
      [583, -562],
      [558, -633],
      [578, -654],
    ],
    2.72,
    3.4
  );
  // Long concrete slip in front of the two rows of boatsheds. The WCC
  // models have the gables but no openings on the water side.
  w.walkway([578, -656], [683, -648.3], 1.68, 1.68, 4.9, false);
  w.walkway([683, -648.3], [788, -640.6], 1.68, 1.68, 6, false);

  for (const [e, n, count, pitch] of [
    [584, -658.7, 13, 3.45],
    [631.3, -655.5, 14, 3.3],
  ]) {
    for (let i = 0; i < count; i++) {
      const x = e + i * pitch,
        y = n + i * pitch * 0.073;

      w.beam(
        [x - 1.3, y - 0.08, 2.7],
        [x + 1.3, y + 0.11, 2.7],
        0.18,
        1.97,
        i % 3 ? 0x424242 : 0x565656
      );
      w.post([x, y + 0.12, 1.68], 3.69, 0.08, 0xaaaaaa);
      w.beam(
        [x - 1.42, y - 0.08, 3.72],
        [x + 1.42, y + 0.12, 3.72],
        0.22,
        0.12,
        PAINT
      );
    }
  }

  w.quay(
    [
      [788, -639],
      [823, -621],
      [807, -584],
      [810, -548],
      [870, -518],
    ],
    2.5,
    3.4
  );
  w.walkway([842, -532], [835, -518], 3.05, 1.3, 2.1);
  w.walkway([852, -526], [846, -514], 3.05, 1.3, 2.1);
}

// The long wharves can stretch hundreds of metres out of shot. Group by
// midpoint for locality but cull against the full extents of every beam.
export function createWaterfront(material: Material, origin = new Vector3()) {
  const wharf = new Wharf();

  for (const draw of [station, queens, lagoon, taranaki, waitangi, clyde])
    draw(wharf);

  const groups = new Map<string, Member[]>();

  for (const member of wharf.members) {
    const m = member.matrix.elements;
    const key = Math.floor(m[12] / 64) + "," + Math.floor(m[14] / 64);
    let group = groups.get(key);

    if (!group) {
      group = [];
      groups.set(key, group);
    }

    group.push(member);
  }

  const unit = new Box3(
    new Vector3(-0.5, -0.5, -0.5),
    new Vector3(0.5, 0.5, 0.5)
  );

  const box = new Box3();
  const sorted: Member[] = [];

  const sections = Array.from(groups.values(), (members) => {
    const bounds = new Box3();
    const start = sorted.length;
    const levels: { limit: number; count: number }[] = [];
    members.sort((a, b) => b.limit - a.limit);

    for (const member of members) {
      sorted.push(member);
      bounds.union(box.copy(unit).applyMatrix4(member.matrix));
      const limit = member.limit;

      if (levels.at(-1)?.limit !== limit) levels.push({ limit, count: 0 });
      levels.at(-1)!.count++;
    }

    bounds.translate(origin);

    return { bounds, start, levels, count: members.length };
  });

  // Static source arrays, one compact instanced draw on WebGPU and WebGL.
  // Only repack from the first changed section. A stationary view uploads
  // nothing, and shortening just the last section costs no upload either.
  const { mesh, lamp } = boxInstances(sorted, material);

  const buffers = [mesh.instanceMatrix, mesh.instanceColor!, lamp].map(
    (attribute) => ({
      attribute,
      source: attribute.array.slice(),
    })
  );

  function update(eye: Vector3, angle: number, view: Frustum) {
    let total = 0,
      retained = 0;

    let changed = false;

    for (const section of sections) {
      const { bounds, levels, start } = section;
      const distance = bounds.distanceToPoint(eye);
      const metres = distance * angle;
      let count = 0;

      // Keep nearby casters off the edge of the screen.
      if (metres < 3 && (distance < 45 || view.intersectsBox(bounds))) {
        for (const level of levels) {
          if (metres >= level.limit) break;
          count += level.count;
        }
      }

      // The common prefix of the first changed section is still in place.
      const skip = changed ? 0 : Math.min(count, section.count);
      retained += skip;

      if (count !== section.count) changed = true;

      if (count > skip) {
        for (const { attribute, source } of buffers) {
          const size = attribute.itemSize;
          attribute.array.set(
            source.subarray((start + skip) * size, (start + count) * size),
            (total + skip) * size
          );
        }
      }

      section.count = count;
      total += count;
    }

    mesh.count = total;
    mesh.visible = total > 0;

    if (changed)
      for (const { attribute } of buffers) send(attribute, total, retained);
  }

  return { mesh, update, sections };
}
