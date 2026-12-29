import { describe, expect, it } from "vitest";
import {
  FIRST,
  forksOf,
  joinTwins,
  LAST,
  MEDIAN,
  openFork,
} from "../../scripts/traffic/forks.mjs";

// Bridges mapped as a line for each direction, or for each way out of a fork,
// laid as the one surface they are.

interface Node {
  arms: number[];
}

interface Row {
  x: number;
  z: number;
  dx: number;
  dz: number;
  levels: number[];
  node?: Node;
  open?: number;
}

interface Way {
  one: boolean;
  lanes?: number;
  sections: Row[];
}

const node = (arms: number): Node => ({
  arms: Array.from({ length: arms }, (_, i) => i),
});

/** A one-way road from one place to another, m, `half` its width, at `y`. */
function road(
  [ax, az]: [number, number],
  [bx, bz]: [number, number],
  { half = 4, y = 10, ends = [node(1), node(1)] } = {}
): Way {
  const length = Math.hypot(bx - ax, bz - az);
  const [u, v] = [(bx - ax) / length, (bz - az) / length];
  const steps = Math.round(length / 5);

  const sections = Array.from({ length: steps + 1 }, (_, i): Row => {
    const t = i / steps;

    return {
      x: ax + (bx - ax) * t,
      z: az + (bz - az) * t,
      dx: v * half,
      dz: -u * half,
      levels: [y, y, y],
      node: i === 0 ? ends[0] : i === steps ? ends[1] : undefined,
    };
  });

  return { one: true, sections };
}

const deck = () => true;

describe("two directions of a bridge", () => {
  /** East, and west again `gap` m to the right of it and `up` m higher. */
  const pair = (gap: number, up = 0) => [
    road([0, 0], [60, 0]),
    road([60, 8 + gap], [0, 8 + gap], { y: 10 + up }),
  ];

  it("are one surface with a median, where there's only that between them", () => {
    const [east, west] = pair(2.5, 0.4);
    const seals = joinTwins([east, west], deck);
    expect(seals).toHaveLength(1);

    const middle = seals[0][Math.floor(seals[0].length / 2)];
    // From one's edge at z 4 to the other's at 6.5, a little under each.
    expect(middle.z).toBeCloseTo(5.25);
    expect(Math.hypot(middle.dx, middle.dz)).toBeCloseTo(1.45);
    expect(middle.open).toBe(FIRST | LAST);

    // They meet half way, and have no parapets inside, but do outside.
    for (const { sections } of [east, west]) {
      const row = sections[6];
      expect(row.levels[1]).toBeCloseTo(10.2);
      // Each has the other on its right, the first of its levels.
      expect(row.open).toBe(FIRST);
    }

    expect(middle.levels[1]).toBeCloseTo(10.18);
  });

  it("are two bridges any further apart", () => {
    const [east, west] = pair(MEDIAN + 0.5);
    expect(joinTwins([east, west], deck)).toEqual([]);
    expect(east.sections.some((row) => row.open)).toBe(false);
  });

  it("aren't one if they're one above the other", () => {
    expect(joinTwins(pair(1, 7), deck)).toEqual([]);
  });

  it("aren't bridges where they're on the ground", () => {
    expect(joinTwins(pair(1), () => false)).toEqual([]);
  });
});

describe("a fork on a bridge", () => {
  it("is one road until there's a gap", () => {
    const at = node(3);
    // Two lanes each way out of a road four wide, from the middle of it.
    const before = road([-60, 0], [0, 0], { half: 7, ends: [node(1), at] });
    const left = road([0, 0], [60, -12], { half: 3.5, ends: [at, node(1)] });
    const right = road([0, 0], [60, 12], { half: 3.5, ends: [at, node(1)] });

    const forks = forksOf([before, left, right], deck);
    expect(forks).toHaveLength(1);
    const seal = openFork(forks[0]);

    // They leave from the road's own edges, side by side.
    expect(left.sections[0].z).toBeCloseTo(-3.5);
    expect(right.sections[0].z).toBeCloseTo(3.5);
    // With no parapet between them there, and one again further on.
    expect(left.sections[1].open).toBe(FIRST);
    expect(right.sections[1].open).toBe(LAST);
    expect(left.sections.at(-1)!.open).toBeUndefined();

    // What's left between them is sealed till it's too wide.
    expect(seal!.length).toBeGreaterThan(1);
    const widths = seal!.map((row) => 2 * Math.hypot(row.dx, row.dz));
    expect(Math.max(...widths)).toBeLessThan(4.5);
  });

  it("gives each branch its own lanes' width of the road", () => {
    const at = node(3);
    const ends = [at, node(1)];

    const three = {
      ...road([-60, 0], [0, 0], { half: 5.5, ends: [node(1), at] }),
      lanes: 3,
    };

    const one = {
      ...road([0, 0], [60, -12], { half: 2.25, ends }),
      lanes: 1,
    };

    const two = { ...road([0, 0], [60, 12], { half: 3.9, ends }), lanes: 2 };
    openFork(forksOf([three, one, two], deck)[0]);

    const width = ({ dx, dz }: Row) => 2 * Math.hypot(dx, dz);
    const lane = 11 / 3.18;
    expect(width(one.sections[0])).toBeCloseTo(1.18 * lane);
    expect(width(two.sections[0])).toBeCloseTo(2.18 * lane);
    // The line down the left lane's right is the other two's left edge.
    expect(one.sections[0].z + width(one.sections[0]) / 2).toBeCloseTo(
      two.sections[0].z - width(two.sections[0]) / 2 + 0.18 * lane
    );
    // And each is its own width again further on.
    expect(width(one.sections.at(-1)!)).toBeCloseTo(4.5);
  });

  it("isn't one on the ground", () => {
    const at = node(3);

    const ways = [
      road([-60, 0], [0, 0], { ends: [node(1), at] }),
      road([0, 0], [60, -12], { ends: [at, node(1)] }),
      road([0, 0], [60, 12], { ends: [at, node(1)] }),
    ];

    expect(forksOf(ways, () => false)).toEqual([]);
  });
});
