import { expect, it } from "vitest";
import { Roads } from "../../src/components/scene/traffic/roads";
import { medians } from "../../src/components/scene/traffic/medians";
import { TileIndex } from "../../src/components/scene/terrain/manifest";

const E = 1740000;
const N = 5430000;

const index = new TileIndex({
  crs: "EPSG:2193",
  origin: [E, N],
  rootSize: 1,
  tileCells: 1,
  apron: 0,
  encoding: { offset: 0, scale: 1 },
  levels: [{ level: 0, resolution: 1, range: [0, 1, 0, 1], tiles: [] }],
});

const TWO_WAY = 4;

type Span = [number, number, number, number, number];

const way = (at: [number, number][], spans: Span[]) => ({
  road: "SH1",
  points: at.flatMap(([x, z]) => [E + x, N - z, 0]),
  spans,
  junctions: [],
  links: [],
  legs: [],
});

const lay = (carriageways: Record<string, ReturnType<typeof way>>) =>
  new Roads(
    {
      flags: { tunnel: 1, bridge: 2, twoWay: TWO_WAY },
      junction: { joins: 1, leaves: 2 },
      links: [],
      legs: [],
      carriageways,
    },
    index
  );

/** Points 8 m apart going east from 0 to 400 m, at the z `line` says. */
const along = (line: (x: number) => number) =>
  Array.from({ length: 51 }, (_, i): [number, number] => [i * 8, line(i * 8)]);

type Way = Roads["carriageways"][number];

/** A lane's edge at each point: the kerb's, or the inside one. */
const edge = (road: Way, inside: boolean) =>
  Array.from({ length: road.count }, (_, i) => {
    const lateral =
      road.kerbAt(i) + (inside ? road.pavedLanes[i] * road.laneWidth[i] : 0);

    return [
      road.x[i] + road.rightX[i] * lateral,
      road.z[i] + road.rightZ[i] * lateral,
    ];
  });

/** The sharpest corner in a line, degrees. */
function sharpest(line: number[][]) {
  let most = 0;

  for (let i = 1; i < line.length - 1; i++) {
    const [a, b, c] = [line[i - 1], line[i], line[i + 1]];

    const turn =
      Math.atan2(c[1] - b[1], c[0] - b[0]) -
      Math.atan2(b[1] - a[1], b[0] - a[0]);

    // The short way round: due west is both ends of the scale.
    const short = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    most = Math.max(most, short * (180 / Math.PI));
  }

  return most;
}

/** A two-way road that divides 200 m along: 10 m apart 16 m further on. */
function splits() {
  const apart = (x: number) =>
    Math.min(Math.max((x - 200) / 16, 0), 1) * 5 || 0;

  return lay({
    EAST: way(
      along((x) => -apart(x)),
      [
        [0, 1, 3, TWO_WAY, 100],
        [25, 2, 2, 0, 100],
      ]
    ),
    WEST: way(along(apart).reverse(), [
      [0, 2, 2, 0, 100],
      [25, 2, 3, TWO_WAY, 100],
    ]),
  }).carriageways;
}

it("divides a two-way road without a corner in either way's edges", () => {
  for (const road of splits())
    for (const inside of [false, true])
      expect(sharpest(edge(road, inside))).toBeLessThan(6);
});

it("keeps both ways on one line until they part", () => {
  const [east, west] = splits();

  for (let i = 0; i <= 25; i++) {
    const back = west.count - 1 - i;
    expect(west.x[back]).toBeCloseTo(east.x[i], 6);
    expect(west.z[back]).toBeCloseTo(east.z[i], 6);

    // The line between them is the same line.
    const [ours, theirs] = [edge(east, true)[i], edge(west, true)[back]];
    expect(ours[0]).toBeCloseTo(theirs[0], 2);
    expect(ours[1]).toBeCloseTo(theirs[1], 2);
  }
});

it("is where it's mapped, clear of the split", () => {
  const [east] = splits();
  expect(east.z[40]).toBeCloseTo(-5, 3);
  expect(east.kerbAt(40)).toBeCloseTo(-3.5);
  expect(east.pavedLanes[40]).toBe(2);
});

it("goes round a bend, not inside it", () => {
  const radius = 120;

  const { carriageways } = lay({
    BEND: way(
      Array.from({ length: 24 }, (_, i): [number, number] => [
        radius * Math.sin(i / 15),
        radius * (1 - Math.cos(i / 15)),
      ]),
      [[0, 1, 1, 0, 100]]
    ),
  });

  const [{ x, z }] = carriageways;

  for (let i = 4; i < 20; i++)
    expect(Math.hypot(x[i], z[i] - radius)).toBeCloseTo(radius, 1);
});

it("takes the corner off a mapped wobble", () => {
  const wobble = way(
    along((x) => (x === 200 ? 0.6 : 0)),
    [[0, 1, 1, 0, 100]]
  );

  const [road] = lay({ WOBBLE: wobble }).carriageways;
  expect(Math.abs(road.z[25])).toBeLessThan(0.45);
});

it("leaves the ways round a small island as they're mapped", () => {
  const round = (side: number): [number, number][] => [
    ...Array.from({ length: 10 }, (_, i): [number, number] => [i * 8 - 80, 0]),
    ...Array.from({ length: 7 }, (_, i): [number, number] => [
      8 - 8 * Math.cos((i * Math.PI) / 6),
      side * 8 * Math.sin((i * Math.PI) / 6),
    ]),
    ...Array.from({ length: 10 }, (_, i): [number, number] => [24 + i * 8, 0]),
  ];

  const spans: Span[] = [
    [0, 1, 2, TWO_WAY, 50],
    [10, 1, 1, 0, 50],
    [16, 1, 2, TWO_WAY, 50],
  ];

  const [east] = lay({
    EAST: way(round(-1), spans),
    WEST: way(round(1).reverse(), spans),
  }).carriageways;

  // Half way round, still its own side of the island.
  expect(east.z[13]).toBeLessThan(-7);
  expect(east.pavedLanes[13]).toBe(1);
});

it("opens a lane over a distance, even in stretches too short for one", () => {
  const [road] = lay({
    WIDER: way(
      along(() => 0),
      [
        [0, 1, 1, 0, 100],
        [20, 2, 2, 0, 100],
        [21, 3, 3, 0, 100],
      ]
    ),
  }).carriageways;

  for (let i = 1; i < road.count; i++)
    expect(road.pavedLanes[i] - road.pavedLanes[i - 1]).toBeLessThan(0.2);
  expect(road.pavedLanes[45]).toBe(3);
});

it("keeps a lane that comes and goes on the one side, whole where it's mapped", () => {
  const [road] = lay({
    SHORT: way(
      along(() => 0),
      [
        [0, 2, 2, 0, 100],
        [20, 3, 3, 0, 100],
        [30, 2, 2, 0, 100],
      ]
    ),
  }).carriageways;

  for (let i = 20; i < 30; i++) expect(road.pavedLanes[i]).toBe(3);

  for (let i = 1; i < road.count; i++)
    expect(Math.abs(road.pavedLanes[i] - road.pavedLanes[i - 1])).toBeLessThan(
      0.3
    );

  expect(road.pavedLanes[1]).toBe(2);
  expect(road.pavedLanes[49]).toBe(2);
  // The same edge moves out and back, and the other's straight.
  expect(road.joinsLeft(20)).toBe(road.joinsLeft(30));
});

it("adds a lane to a two-way road without a step across it", () => {
  const roads = lay({
    EAST: way(
      along(() => 0),
      [
        [0, 1, 2, TWO_WAY, 100],
        [25, 2, 3, TWO_WAY, 100],
      ]
    ),
    WEST: way(along(() => 0).reverse(), [
      [0, 1, 3, TWO_WAY, 100],
      [25, 1, 2, TWO_WAY, 100],
    ]),
  });

  const [east, west] = roads.carriageways;

  for (let i = 1; i < east.count; i++)
    expect(Math.abs(east.kerbAt(i) - east.kerbAt(i - 1))).toBeLessThan(0.4);

  // Their dividing line is one line, all the way.
  for (let i = 0; i < east.count; i++) {
    const inside = (road: Way, k: number) =>
      road.kerbAt(k) + road.pavedLanes[k] * road.laneWidth[k];

    expect(inside(east, i)).toBeCloseTo(-inside(west, west.count - 1 - i), 4);
  }
});

it("seals a narrow median across, and not a wide one", () => {
  const apart = (gap: number) => {
    const roads = lay({
      EAST: way(
        along(() => -(gap / 2 + 1.75)),
        [[0, 1, 1, 0, 100]]
      ),
      WEST: way(along(() => gap / 2 + 1.75).reverse(), [[0, 1, 1, 0, 100]]),
    });

    const median = medians(roads).get(roads.carriageways[0])!;

    return { width: median.width[25], joined: median.joined[25] };
  };

  expect(apart(3)).toEqual({ width: expect.closeTo(1.5, 3), joined: 1 });
  expect(apart(20)).toEqual({ width: expect.closeTo(1.2, 3), joined: 0 });
});

it("finds what's just outside a bend between two stretches", () => {
  const roads = lay({
    CORNER: way(
      [
        [0, 0],
        [100, 0],
        [170, 70],
      ],
      [[0, 1, 1, 0, 50]]
    ),
  });

  const out = { carriageway: 0, s: 0, lateral: 0, i: 0 };
  const [road] = roads.carriageways;
  const x = road.x[1] + 0.3;
  const z = road.z[1] - 0.9;
  expect(roads.find(x, road.y[1], z, 0.92, 0.38, out)).toBe(true);
  expect(out.lateral).toBeLessThan(0);
});
