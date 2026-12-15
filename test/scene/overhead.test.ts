import { describe, expect, it } from "vitest";
import {
  RAIL_TOP,
  RailNetwork,
} from "../../src/components/scene/trains/network";
import { overhead } from "../../src/components/scene/trains/overhead";
import { MATANGI } from "../../src/components/scene/trains/run";
import { originIndex } from "../fixtures/terrain";

const flags = { tunnel: 1, bridge: 2, model: 4, electrified: 8 };

function spans(ways: number[][]) {
  // Two parallel tracks, four metres apart, rising along the grade.
  const nodes = [0, 4].flatMap((x) =>
    [0, 1, 2, 3, 4].flatMap((i) => [x, i * 11, i * 0.25])
  );

  const network = new RailNetwork(
    { flags, nodes, ways, platforms: [] },
    originIndex()
  );

  const wires = overhead(network);

  const records = Array.from({ length: wires.length / 8 }, (_, i) =>
    wires.slice(i * 8, i * 8 + 8)
  );

  return { network, records };
}

describe("railway overhead", () => {
  it("skips unelectrified tracks, tunnels and empty spans", () => {
    const { records } = spans([
      [0, 0, 1],
      [9, 1, 2],
      [8, 2, 2],
    ]);

    expect(records).toHaveLength(0);
  });

  it("follows an electrified bridge at collector height with a sagging messenger", () => {
    const { network, records } = spans([[10, 0, 1, 2, 3, 4]]);
    const contact = records.filter((line) => Math.abs(line[7] - 0.042) < 1e-6);

    const messenger = records.filter(
      (line) => Math.abs(line[7] - 0.035) < 1e-6
    );

    expect(contact).toHaveLength(4);

    for (const [i, line] of contact.entries()) {
      expect(line[4]).toBeCloseTo(
        network.point(i + 1)[1] + RAIL_TOP + MATANGI.height + 1.3
      );
      expect(messenger[i][4]).toBeGreaterThan(line[4]);
    }

    expect(messenger[1][4] - contact[1][4]).toBeLessThan(
      messenger[3][4] - contact[3][4]
    );
  });

  it("shares supports between adjoining ways and keeps them outside paired tracks", () => {
    const { records } = spans([
      [8, 0, 1, 2],
      [8, 2, 3, 4],
      [8, 5, 6, 7, 8, 9],
    ]);

    const masts = records.filter((line) => line[7] > 0.17);
    expect(masts).toHaveLength(5);

    for (const [x] of masts) expect(x < 0 || x > 4).toBe(true);
  });
});
