import { describe, expect, it } from "vitest";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  SphereGeometry,
  Vector3,
} from "three/webgpu";
import { Rays } from "../../scripts/models/rays";
import {
  PaneBuilder,
  type Station,
} from "../../scripts/cities/wellington/civic/shapes";
import { inLine } from "../../scripts/models/inLine";
import { type Nearby, OPEN_RANGE, panesOf } from "../../scripts/models/panes";
import { withoutRooms } from "../../scripts/models/rooms";

type Vec = [number, number, number];

/** A flat four-sided sheet from its corners, all of one grey and glow. */
interface Sheet {
  corners: [Vec, Vec, Vec, Vec];
  tone?: number;
  glow?: number;
}

function solidOf(sheets: Sheet[]) {
  const [position, color, glow]: number[][] = [[], [], []];

  for (const { corners, tone = 0.5, glow: lit = 0 } of sheets)
    for (const i of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[i]);
      color.push(tone, tone, tone);
      glow.push(lit, lit, lit);
    }

  const shape = new BufferGeometry();

  for (const [name, values] of Object.entries({ position, color, glow }))
    shape.setAttribute(name, new BufferAttribute(Float32Array.from(values), 3));

  return shape;
}

/** A sheet of glass at z = 0 that looks out along z. */
function glassOf(left: number, right: number, foot: number, head: number) {
  const corners: Vec[] = [
    [left, foot, 0],
    [right, foot, 0],
    [right, head, 0],
    [left, head, 0],
  ];

  const [position, normal, pane, look]: number[][] = [[], [], [], []];

  for (const i of [0, 1, 2, 0, 2, 3]) {
    position.push(...corners[i]);
    normal.push(0, 0, 1);
    pane.push(corners[i][0] / 1.5, 0.5, 1.5, 0);
    look.push(0.04, 0.2, 0.1, 0);
  }

  const shape = new BufferGeometry();

  for (const [name, values, size] of [
    ["position", position, 3],
    ["normal", normal, 3],
    ["pane", pane, 4],
    ["look", look, 4],
  ] as const)
    shape.setAttribute(
      name,
      new BufferAttribute(Float32Array.from(values), size)
    );

  return shape;
}

/** What's round a room from `left` to `right`, behind the glass: 3 m high. */
const room = (left: number, right: number, tone: number, glow: number) => {
  const [near, far, foot, head] = [0, -5, 0, 3];

  const walls: [Vec, Vec, Vec, Vec][] = [
    // Its floor, its ceiling, its back, and either side.
    [
      [left, foot, near],
      [right, foot, near],
      [right, foot, far],
      [left, foot, far],
    ],
    [
      [left, head, near],
      [right, head, near],
      [right, head, far],
      [left, head, far],
    ],
    [
      [left, foot, far],
      [right, foot, far],
      [right, head, far],
      [left, head, far],
    ],
    [
      [left, foot, near],
      [left, foot, far],
      [left, head, far],
      [left, head, near],
    ],
    [
      [right, foot, near],
      [right, foot, far],
      [right, head, far],
      [right, head, near],
    ],
  ];

  return walls.map((corners): Sheet => ({ corners, tone, glow }));
};

/** The same walls a hand's width further out, as they're seen from there. */
const outside = (left: number, right: number): Sheet[] => {
  const out = 0.2;

  const further = ([x, y, z]: Vec): Vec => [
    x,
    y === 3 ? y + out : y - out,
    z === 0 ? z : z - out,
  ];

  return room(left - out, right + out, 0.7, 0).map(
    ({ corners: [a, b, c, d], tone }) => ({
      tone,
      corners: [further(a), further(b), further(c), further(d)],
    })
  );
};

const count = (shape?: BufferGeometry) =>
  (shape?.getAttribute("position").count ?? 0) / 6;

const none = new Float32Array(0);

describe("rays", () => {
  it("meet what three's own do, as far along", () => {
    const shape = new SphereGeometry(5, 24, 16).toNonIndexed();
    const position = shape.getAttribute("position");
    const rays = new Rays(Float32Array.from(position.array));
    const mesh = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide }));
    let met = 0;

    for (let i = 0; i < 200; i++) {
      const from = new Vector3(Math.sin(i) * 9, Math.cos(i * 3) * 7, i % 11);
      const past = new Vector3(Math.cos(i * 5), Math.sin(i * 7), Math.sin(i));
      const way = past.multiplyScalar(8).sub(from).normalize();
      const [hit] = new Raycaster(from, way).intersectObject(mesh);
      const first = rays.first(from.toArray(), way.toArray());
      expect(first >= 0).toBe(!!hit);

      if (!hit) continue;
      met++;
      expect(rays.distance).toBeCloseTo(hit.distance, 3);
      // Any at all will do, if it's only whether there's something there.
      expect(rays.first(from.toArray(), way.toArray(), 100, true)).not.toBe(-1);
      expect(
        rays.first(from.toArray(), way.toArray(), hit.distance - 0.1)
      ).toBe(-1);
    }

    expect(met).toBeGreaterThan(40);
  });
});

describe("a model's rooms", () => {
  const inside = room(0, 6, 0.4, 0.5);

  it("are what's shut in by its glass", () => {
    const solid = solidOf([...inside, ...outside(0, 6)]);
    const glass = glassOf(-0.2, 6.2, -0.2, 3.2);
    const { shell, rooms } = withoutRooms(solid, glass, none);
    expect(count(rooms)).toBe(5);
    // The room's own grey, and the walls' outside.
    expect(rooms!.getAttribute("color").getX(0)).toBeCloseTo(0.4);
    expect(count(shell)).toBe(5);
  });

  it("aren't a porch, or a room that's open to the street", () => {
    const solid = solidOf([...inside, ...outside(0, 6)]);
    const half = glassOf(-0.2, 3, -0.2, 3.2);
    expect(withoutRooms(solid, half, none).rooms).toBeUndefined();
    expect(withoutRooms(solid, undefined, none)).toEqual({ shell: solid });
  });

  it("can be shut in by the city's own walls", () => {
    // Only a front, stood before one of the council's blocks.
    const front = solidOf([
      {
        corners: [
          [0, 0, -1],
          [6, 0, -1],
          [6, 3, -1],
          [0, 3, -1],
        ],
      },
    ]);

    const glass = glassOf(-0.2, 6.2, -0.2, 3.2);
    expect(withoutRooms(front, glass, none).rooms).toBeUndefined();

    const block = solidOf(outside(0, 6)).getAttribute("position").array;

    const { rooms, shell } = withoutRooms(
      front,
      glass,
      Float32Array.from(block)
    );

    expect(count(rooms)).toBe(1);
    expect(shell).toBeUndefined();
  });
});

describe("a model's panes", () => {
  // With a thin wall between them.
  const solid = solidOf([...room(0, 3.98, 0.3, 0), ...room(4.02, 9, 0.6, 0.8)]);

  it("are cut where one room gives way to the next, each lit all over", () => {
    const { shape, open } = panesOf(glassOf(0, 9, 0, 3), solid, none);
    const position = shape.getAttribute("position");
    const behind = shape.getAttribute("behind");
    const glows = new Map<number, number[]>();

    for (let i = 0; i < position.count; i++) {
      const glow = behind.getY(i);
      glows.set(glow, [...(glows.get(glow) ?? []), position.getX(i)]);
    }

    // Two rooms, two panes: a dark one up to the wall between, and a lit one.
    expect([...glows.keys()].sort()).toEqual([
      0,
      expect.closeTo(Math.sqrt(0.8), 1),
    ]);
    expect(shape.index!.count).toBe(12);
    const [dark, lit] = [...glows].sort().map(([, across]) => across);
    expect(Math.max(...dark)).toBeCloseTo(4, 1);
    expect(Math.min(...lit)).toBeCloseTo(4, 1);

    // Greys are kept as square roots, so dark ones have enough steps.
    const greys = Array.from({ length: position.count }, (_, i) =>
      Number((behind.getX(i) ** 2).toFixed(1))
    );

    expect([...new Set(greys)].sort()).toEqual([0.3, 0.6]);
    // They're solid from where a 3 m room's ten pixels high.
    expect(open).toBeCloseTo(0.3, 2);
    expect(open).toBeLessThan(OPEN_RANGE);
    expect(behind.getZ(0) * OPEN_RANGE).toBeCloseTo(open, 5);
  });

  it("are cut along the outline of a brace just inside them", () => {
    const brace: Sheet = {
      corners: [
        [5, 0.2, -0.4],
        [5.4, 0.2, -0.4],
        [7.4, 2.8, -0.4],
        [7, 2.8, -0.4],
      ],
      tone: 0.9,
    };

    const { shape } = panesOf(
      glassOf(4, 9, 0, 3),
      solidOf([...room(4.02, 9, 0.6, 0.8), brace]),
      none
    );

    const position = shape.getAttribute("position");
    const greys = new Map<string, number>();

    for (let i = 0; i < shape.index!.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => shape.index!.getX(i + k));

      const [u, v, x, y] = [
        position.getX(b) - position.getX(a),
        position.getY(b) - position.getY(a),
        position.getX(c) - position.getX(a),
        position.getY(c) - position.getY(a),
      ];

      const grey = (shape.getAttribute("behind").getX(a) ** 2).toFixed(1);
      greys.set(grey, (greys.get(grey) ?? 0) + Math.abs(u * y - v * x) / 2);
    }

    // The room's one grey all over, as if the brace weren't there.
    expect([...greys.keys()].sort()).toEqual(["0.6", "0.9"]);
    expect(greys.get("0.9")).toBeCloseTo(0.4 * 2.6, 2);
    expect(greys.get("0.6")).toBeCloseTo(15 - 0.4 * 2.6, 2);
  });

  it("look into another model's rooms, where those are behind them", () => {
    const other = solidOf(room(4, 9, 0.6, 0.8));
    const position = other.getAttribute("position");
    const sheets = position.count / 3;

    const nearby = {
      corners: Float32Array.from(position.array),
      looks: Float32Array.from({ length: 2 * sheets }, (_, i) =>
        i % 2 ? 0.8 : 0.6
      ),
    };

    // Its own model's only a kerb.
    const kerb: Sheet = {
      corners: [
        [4, 0, 1],
        [9, 0, 1],
        [9, 0, 2],
        [4, 0, 2],
      ],
    };

    const glowOf = (nearby?: Nearby) =>
      panesOf(glassOf(4, 9, 0, 3), solidOf([kerb]), none, nearby)
        .shape.getAttribute("behind")
        .getY(0) ** 2;

    expect(glowOf()).toBe(0);
    expect(glowOf(nearby)).toBeCloseTo(0.8, 1);
  });

  it("face out of a building, whichever way round it they're laid", () => {
    const stations: Station[] = [
      { at: [0, 0], out: [0, 1] },
      { at: [2, 0], out: [0, 1] },
    ];

    for (const [a, b] of [stations, stations.toReversed()]) {
      const panes = new PaneBuilder();

      panes.bay(a, b, {
        bay: 0,
        off: 0,
        foot: [0, 0],
        head: [3, 3],
        lookAt: { tone: 0, day: 0, night: 0, mesh: 0 },
      });
      const shape = panes.build();
      expect(shape.getAttribute("normal").getZ(0)).toBe(1);
      // And they're wound to suit.
      shape.deleteAttribute("normal");
      shape.computeVertexNormals();
      expect(shape.getAttribute("normal").getZ(0)).toBeCloseTo(1);
    }
  });

  it("are whole where there's one room behind them", () => {
    const { shape } = panesOf(glassOf(4, 9, 0, 3), solid, none);
    expect(shape.index!.count).toBe(6);
  });
});

describe("panes in line", () => {
  /** Two bays side by side and two over them, the last with a room lit. */
  function wall(lit: number) {
    const panes = new PaneBuilder();

    const back = (x: number, y: number, glow: number): Sheet => ({
      corners: [
        [x, y, -0.3],
        [x + 2, y, -0.3],
        [x + 2, y + 3, -0.3],
        [x, y + 3, -0.3],
      ],
      tone: 0.3,
      glow,
    });

    const rooms: Sheet[] = [];

    for (const foot of [0, 3])
      for (const bay of [0, 1]) {
        panes.bay(
          { at: [2 * bay, 0], out: [0, 1] },
          { at: [2 * bay + 2, 0], out: [0, 1] },
          {
            bay,
            off: 0,
            foot: [foot, foot],
            head: [foot + 3, foot + 3],
            rise: 3,
            lookAt: { tone: 0.04, day: 0.5, night: 0.1, mesh: 0 },
          }
        );
        rooms.push(back(2 * bay, foot, foot && bay ? lit : 0));
      }

    return panesOf(panes.build(), solidOf(rooms), none).shape;
  }

  it("are made one, with their frames where they were", () => {
    const shape = inLine(wall(0), 4);
    expect(shape.index!.count).toBe(6);

    const [position, pane] = ["position", "pane"].map((name) =>
      shape.getAttribute(name)
    );

    // A frame at each whole number: every 2 m along, and every 3 m up.
    for (let i = 0; i < 4; i++) {
      expect(pane.getX(i)).toBeCloseTo(position.getX(i) / 2);
      expect(pane.getY(i)).toBeCloseTo(position.getY(i) / 3);
    }

    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox!;
    expect([min, max].map((v) => v.toArray())).toEqual([
      [0, 0, 0],
      [4, 6, 0],
    ]);
    // And still facing out.
    expect(shape.getAttribute("normal").getZ(0)).toBeCloseTo(1);
    shape.deleteAttribute("normal");
    shape.computeVertexNormals();
    expect(shape.getAttribute("normal").getZ(0)).toBeCloseTo(1);
  });

  it("stay apart where one's lit", () => {
    const shape = inLine(wall(0.5), 4);
    // The two below as one, and one each over them.
    expect(shape.index!.count).toBe(18);
    const behind = shape.getAttribute("behind");

    const glows = Array.from({ length: behind.count }, (_, i) =>
      Number((behind.getY(i) ** 2).toFixed(1))
    );

    expect(glows.filter((glow) => glow === 0.5)).toHaveLength(4);
  });
});
