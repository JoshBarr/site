import { Box3, BufferAttribute, BufferGeometry, Vector3 } from "three/webgpu";
import { STREET_MARGIN } from "./pavement";
import { type Median, medians } from "./medians";
import type { RampMerges } from "./merges";
import {
  HIGHWAY_DECK as DECK,
  HIGHWAY_SKIRT as SKIRT,
  type Carriageway,
  type Roads,
} from "./roads";

// The highways' surfaces, low poly, in chunks: each carriageway's lanes as
// a strip a little above the ground, with shoulders sunk into it, and decks
// over bridges, on piers where there's room under them and walled in at
// their abutments. Nothing's laid through tunnels: those have their own
// floors (see tunnels/). Lane markings are drawn by the material from
// `mark`.

/** Parts of the road, for their `part` attribute. */
export const ASPHALT = 0;
const CONCRETE = 1;

const PARAPET = 0.9;

/**
 * What the last of a `mark` says of a road with traffic coming the other way
 * past its lanes: they're counted from the kerb, or from the centre line.
 */
export const TWO_WAY = 1;
export const FROM_CENTRE = 2;

/**
 * Further above the ground than its skirts reach, m, the road's on a
 * structure, whether or not the map calls it a bridge: the bare earth dips
 * at an abutment, and the road doesn't.
 */
const LIFTED = SKIRT;

/**
 * A deck this near the ground, m, is walled in down to it: its abutments.
 * Higher, it stands on piers this far apart, m along, each this share of
 * the carriageway across and this long, sunk this far into the ground.
 */
const ABUTMENT = 4;
const PIER_SPACING = 32;
const PIER_ACROSS = 0.6;
const PIER_ALONG = 1.6;
const SUNK = 2;

/** Road built in square chunks this wide, m, each on its own. */
const CHUNK = 1500;

type Point = [number, number, number];

/**
 * A square of road: its world bounds, and its geometry when wanted, the
 * road on the ground apart from the decks, which cast shadows. Either's
 * null where the square has none.
 */
export interface RoadChunk {
  key: string;
  box: Box3;
  build(): { ground: BufferGeometry | null; decks: BufferGeometry | null };
}

interface Segment {
  road: Carriageway;
  i: number;
}

class Builder {
  position: number[] = [];
  part: number[] = [];
  mark: number[] = [];

  triangle(part: number, mark: number[][], ...points: Point[]) {
    points.forEach((p, k) => {
      this.position.push(...p);
      this.part.push(part);
      this.mark.push(...(mark[k] ?? [0, 0, 0, 0]));
    });
  }

  quad(
    part: number,
    a: Point,
    b: Point,
    c: Point,
    d: Point,
    marks: number[][] = []
  ) {
    this.triangle(part, [marks[0], marks[1], marks[2]], a, b, c);
    this.triangle(part, [marks[0], marks[2], marks[3]], a, c, d);
  }

  geometry() {
    if (!this.position.length) return null;

    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(this.position), 3)
    );
    geometry.setAttribute(
      "part",
      new BufferAttribute(new Float32Array(this.part), 1)
    );
    geometry.setAttribute(
      "mark",
      new BufferAttribute(new Float32Array(this.mark), 4)
    );
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    return geometry;
  }
}

/** Across this carriageway's surface at point i: its edges, m from the line. */
function edges(road: Carriageway, i: number, extra = 0, median?: Median) {
  const kerb = road.kerbAt(i);
  const lanes = road.pavedLanes[i] * road.laneWidth[i];
  const inside = median ? median.width[i] : road.shoulder(i);

  return {
    kerb,
    left: road.leftEdge(i) - extra,
    right: kerb + lanes + inside,
    up: median?.up[i] ?? 0,
  };
}

const at = (
  road: Carriageway,
  i: number,
  lateral: number,
  up: number
): Point => [
  road.x[i] + road.rightX[i] * lateral,
  road.y[i] + up,
  road.z[i] + road.rightZ[i] * lateral,
];

/** How far down a deck's sides go at point i, m: to the ground, near it. */
const sideDepth = (road: Carriageway, i: number) =>
  road.clear[i] < ABUTMENT ? Math.max(DECK, road.clear[i] + SUNK) : DECK;

/**
 * Piers under the deck from point i to the next, wherever one's due along
 * the carriageway and the deck's clear of its abutments.
 */
function buildPiers(b: Builder, road: Carriageway, i: number) {
  const j = i + 1;
  const length = road.s[j] - road.s[i];

  for (
    let s = Math.ceil(road.s[i] / PIER_SPACING) * PIER_SPACING;
    s < road.s[j];
    s += PIER_SPACING
  ) {
    const t = (s - road.s[i]) / length;
    const mix = (a: Float32Array) => a[i] + (a[j] - a[i]) * t;
    const clear = mix(road.clear);

    if (clear < ABUTMENT) continue;

    const width = road.pavedLanes[i] * road.laneWidth[i];
    const middle = road.kerbAt(i) + width / 2;
    const across = (width * PIER_ACROSS) / 2;
    const along = PIER_ALONG / 2;
    // Along the road, and to its right.
    const ax = (road.x[j] - road.x[i]) / length;
    const az = (road.z[j] - road.z[i]) / length;
    const rx = mix(road.rightX);
    const rz = mix(road.rightZ);
    const x = mix(road.x) + rx * middle;
    const y = mix(road.y);
    const z = mix(road.z) + rz * middle;

    const corner = (r: number, a: number, up: number): Point => [
      x + rx * r * across + ax * a * along,
      y + up,
      z + rz * r * across + az * a * along,
    ];

    const top = -DECK;
    const bottom = -clear - SUNK;

    const ring: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];

    ring.forEach(([r0, a0], k) => {
      const [r1, a1] = ring[(k + 1) % ring.length];

      b.quad(
        CONCRETE,
        corner(r0, a0, bottom),
        corner(r1, a1, bottom),
        corner(r1, a1, top),
        corner(r0, a0, top)
      );
    });
  }
}

function buildSegment(
  ground: Builder,
  decks: Builder,
  roads: Roads,
  { road, i }: Segment,
  median: Median,
  merges?: RampMerges
) {
  const { bridge, twoWay } = roads.flags;
  const j = i + 1;

  const structure =
    (road.flags[i] & bridge) !== 0 ||
    road.clear[i] > LIFTED ||
    road.clear[j] > LIFTED;

  const b = structure ? decks : ground;

  // Move the seal, fascia and parapet together. The mainline's lane
  // coordinates stay fixed on the median side as the new lane opens.
  const taper = merges?.widths.get(road)?.get(i);
  const ei = edges(road, i, taper?.from, median);
  const ej = edges(road, j, taper?.to, median);
  const shared = (road.flags[i] & twoWay) !== 0;
  // The other way's seal carries on from this one's inside edge.
  const joined = median.joined[i] !== 0 && median.joined[j] !== 0;

  const reverse =
    !!taper ||
    (road.pavedLanes[i] !== road.lanes[i]
      ? road.joinsLeft(i)
      : road.joinsLeft(j));

  // Keep the dividers in place and run the outside line from the
  // highway shoulder to the narrower margin of the ramp.
  const markAt = (k: number, lateral: number, kerb: number) => {
    const lanes = road.pavedLanes[k];
    const across = (lateral - kerb) / road.laneWidth[k];
    let edge = lanes;

    if (taper) {
      const { full } = taper;
      const margin = (full * STREET_MARGIN) / (taper.lanes + 2 * STREET_MARGIN);
      const travel = full + kerb - road.leftEdge(k) - margin;
      edge +=
        (((k === i ? taper.from : taper.to) / full) * travel) /
        road.laneWidth[k];
    }

    return [
      reverse ? lanes - across : across,
      road.s[k],
      edge,
      taper
        ? 2 + lanes + (taper.lanes - 1)
        : shared
          ? reverse
            ? FROM_CENTRE
            : TWO_WAY
          : 0,
    ];
  };

  const strip = (
    part: number,
    li: number,
    ui: number,
    lj: number,
    uj: number,
    li2: number,
    ui2: number,
    lj2: number,
    uj2: number
  ) =>
    b.quad(
      part,
      at(road, i, li, ui),
      at(road, j, lj, uj),
      at(road, j, lj2, uj2),
      at(road, i, li2, ui2),
      [
        markAt(i, li, ei.kerb),
        markAt(j, lj, ej.kerb),
        markAt(j, lj2, ej.kerb),
        markAt(i, li2, ei.kerb),
      ]
    );

  // The surface.
  strip(ASPHALT, ei.left, 0, ej.left, 0, ei.right, ei.up, ej.right, ej.up);

  if (structure) {
    // Parapets on the outer edges, the deck's sides and underneath.
    const sides: [number, number][] = [[ei.left, ej.left]];

    if (!joined) sides.push([ei.right, ej.right]);

    const di = -sideDepth(road, i);
    const dj = -sideDepth(road, j);

    // The parapet and fascia share a vertical plane and finish.
    // One quad reaches from the bottom of the deck to the top rail.
    for (const [a, c] of sides)
      strip(CONCRETE, a, di, c, dj, a, PARAPET, c, PARAPET);

    buildPiers(b, road, i);

    strip(
      CONCRETE,
      ei.left,
      -DECK,
      ej.left,
      -DECK,
      ei.right,
      -DECK,
      ej.right,
      -DECK
    );
  } else {
    // Shoulders sloping down into the ground, so the road sits in it.
    strip(
      CONCRETE,
      ei.left - SKIRT,
      -SKIRT,
      ej.left - SKIRT,
      -SKIRT,
      ei.left,
      0,
      ej.left,
      0
    );

    if (!joined) {
      strip(
        CONCRETE,
        ei.right,
        ei.up,
        ej.right,
        ej.up,
        ei.right + SKIRT,
        -SKIRT,
        ej.right + SKIRT,
        -SKIRT
      );
    }
  }
}

// Local traffic fades on the taper. Index the same triangles for its
// wheels, wound upwards like the streets, without the deck's other faces.
export function rampSurface(merges: RampMerges) {
  const position: number[] = [],
    indices: number[] = [];

  for (const [road, segments] of merges.widths) {
    for (const [i, { from: a, to: b }] of segments) {
      const n = position.length / 3;

      // The bake only joins divided carriageways.
      const from = edges(road, i, a),
        to = edges(road, i + 1, b);

      position.push(
        ...at(road, i, from.left, 0),
        ...at(road, i + 1, to.left, 0),
        ...at(road, i + 1, to.right, 0),
        ...at(road, i, from.right, 0)
      );
      indices.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(indices);

  return geometry;
}

/** Every carriageway's surface out of the tunnels, in chunks. */
export function createRoadChunks(
  roads: Roads,
  merges?: RampMerges
): RoadChunk[] {
  const { tunnel } = roads.flags;

  const cells = new Map<string, { box: Box3; segments: Segment[] }>();

  const cellAt = (x: number, z: number) => {
    const key = `${Math.floor(x / CHUNK)}_${Math.floor(z / CHUNK)}`;
    let cell = cells.get(key);

    if (!cell) {
      cell = { box: new Box3(), segments: [] };
      cells.set(key, cell);
    }

    return cell;
  };

  const inside = medians(roads);
  const corner = new Vector3();

  const grow = (cell: { box: Box3 }, road: Carriageway, i: number) => {
    const r = 20;
    cell.box.expandByPoint(
      corner.set(
        road.x[i] - r,
        road.y[i] - Math.max(DECK, road.clear[i]) - SUNK,
        road.z[i] - r
      )
    );
    cell.box.expandByPoint(
      corner.set(road.x[i] + r, road.y[i] + PARAPET, road.z[i] + r)
    );
  };

  for (const road of roads.carriageways) {
    for (let i = 0; i < road.count - 1; i++) {
      if (road.flags[i] & tunnel) continue;

      const cell = cellAt(
        (road.x[i] + road.x[i + 1]) / 2,
        (road.z[i] + road.z[i + 1]) / 2
      );

      cell.segments.push({ road, i });
      grow(cell, road, i);
      grow(cell, road, i + 1);
    }
  }

  return [...cells].map(([key, { box, segments }]) => ({
    key,
    box,
    build: () => {
      const ground = new Builder();
      const decks = new Builder();

      for (const segment of segments) {
        const median = inside.get(segment.road)!;
        buildSegment(ground, decks, roads, segment, median, merges);
      }

      return { ground: ground.geometry(), decks: decks.geometry() };
    },
  }));
}
