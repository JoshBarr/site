import { expect, it } from "vitest";
import { type Place, settle } from "../../scripts/trains/streetTrack";
import type { NetworkFile } from "../../src/components/scene/trains/network";

// A siding that runs 300 m north, with a point every 10 m, and a running line
// beside it, over ground 5 m up with a street across them a little lower.

const flags = { tunnel: 1, bridge: 2, model: 4, electrified: 8 };
const STEPS = 31;

const nodes = [0, 6].flatMap((e) =>
  Array.from({ length: STEPS }, (_, k) => [e, k * 10, 5]).flat()
);

const along = (from: number) =>
  Array.from({ length: STEPS }, (_, k) => from + k);

const file: NetworkFile = {
  flags,
  nodes,
  ways: [
    [flags.model, ...along(0)],
    [flags.model | flags.electrified, ...along(STEPS)],
  ],
  platforms: [],
};

const GROUND = 5;
const STREET = 4.6;
const BED = -0.6;

/** With streets from one northing to another. */
const over =
  (...streets: [number, number][]) =>
  async (places: Place[]) =>
    places.map(([, n]) => {
      const street = streets.some(([from, to]) => n >= from && n <= to);

      return { y: street ? STREET : GROUND, street };
    });

const run = (surface: ReturnType<typeof over>, crossings: number[][] = []) =>
  settle(file, surface, crossings, { bed: BED, scale: 1 });

const height = ({ nodes: own }: NetworkFile, i: number) => own[3 * i + 2];

it("lays a siding flush where it crosses a street, in a way of its own", async () => {
  const settled = await run(over([138, 152]));
  const street = settled.flags.street!;
  const laid = settled.ways.filter(([own]) => own & street);
  expect(laid).toHaveLength(1);
  const [own, ...points] = laid[0];
  expect(own).toBe(flags.model | street);
  expect(points.filter((i) => i < 2 * STEPS)).toEqual([13, 14, 15, 16]);
  expect(height(settled, 14)).toBeCloseTo(STREET + BED);

  // It comes up out of it over a while, and then it's as it was.
  expect(height(settled, 17)).toBeGreaterThan(height(settled, 16));
  expect(height(settled, 18)).toBeGreaterThan(height(settled, 17));
  expect(height(settled, 19)).toBe(5);
  expect(height(settled, 10)).toBe(5);

  // The rest of it's still there, and the ways there were keep their places.
  expect(settled.ways[0]).toEqual([flags.model, ...along(0).slice(0, 14)]);
  expect(settled.ways[1]).toEqual(file.ways[1]);
  expect(settled.ways[2]).toEqual(laid[0]);
  expect(settled.ways[3]).toEqual([flags.model, ...along(0).slice(16)]);
});

it("follows the seal where it dips between the siding's points", async () => {
  const camber = (n: number) => STREET - 0.1 * Math.sin((n - 138) / 4);

  const settled = await run(async (places) =>
    (await over([128, 162])(places)).map((own, k) =>
      own.street ? { ...own, y: camber(places[k][1]) } : own
    )
  );

  const [, ...points] = settled.ways.find(
    ([own]) => own & settled.flags.street!
  )!;

  const [n, y] = [1, 2].map((k) => points.map((i) => settled.nodes[3 * i + k]));

  for (let k = 1; k < points.length; k++) {
    expect(n[k] - n[k - 1]).toBeLessThan(2.2);
    const middle = (n[k] + n[k - 1]) / 2;

    if (middle < 128 || middle > 162) continue;
    expect((y[k] + y[k - 1]) / 2 - BED).toBeCloseTo(camber(middle), 1);
  }
});

it("leaves a running line on its ballast", async () => {
  const settled = await run(over([138, 152]));

  for (const i of along(STEPS)) expect(height(settled, i)).toBe(5);
});

it("keeps the rails in the seal between two streets that are close", async () => {
  const near = await run(over([100, 108], [131, 139]));
  const far = await run(over([100, 108], [191, 199]));

  const laid = ({ ways, flags: own }: NetworkFile) =>
    ways.filter(([way]) => way & own.street!).length;

  expect(laid(near)).toBe(1);
  expect(laid(far)).toBe(2);
});

it("leaves a level crossing to its deck", async () => {
  const settled = await run(over([138, 152]), [[0, 145]]);
  expect(settled.ways).toEqual(file.ways);
  expect(settled.nodes).toEqual(file.nodes);
});

it("changes nothing the second time", async () => {
  const surface = over([138, 152]);
  const once = await run(surface);

  const twice = await settle(once, surface, [], { bed: BED, scale: 1 });
  expect(twice).toEqual(once);
});
