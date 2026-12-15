import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { audit } from "../../scripts/traffic/audit.mjs";
import {
  solveGrades,
  stripHeight,
  normal,
} from "../../scripts/traffic/grade.mjs";
import { pavement } from "../../src/components/scene/traffic/pavement";

function row(x: number, h: number, node = {}, side = 1) {
  return { x, z: 0, dx: 0, dz: -3 * side, levels: [h - 2, h, h + 2], node };
}

describe("network grading in survey metres", () => {
  it("matches reversed abutments, respects decks and leaves a separate crossing below", () => {
    function fit(reverse: boolean) {
      const join = {};
      const a = [row(-4, 12), row(0, 12, join)];
      const b = [row(4, 0, {}, -1), row(0, 0, join, -1)];
      const low = [row(-2, 1), row(0, 1), row(2, 1)];

      const ways = [
        { sections: a, bridge: true },
        { sections: b, ramp: true },
        { sections: low },
      ];

      solveGrades(reverse ? ways.reverse() : ways);
      expect(a[1].levels).toEqual([...b[1].levels].reverse());
      // The absolute grade limit is 18%, but joining a flat deck
      // at that grade would create a sharp crest. Test both bounds.
      expect(b[0].levels[1]).toBeGreaterThanOrEqual(12 - 4 * 0.18);
      const change = (a[0].levels[1] + b[0].levels[1] - 2 * a[1].levels[1]) / 4;
      expect(Math.abs(change)).toBeLessThanOrEqual(0.071);
      expect(a[1].levels[1]).toBeGreaterThanOrEqual(12);
      expect(stripHeight({ sections: low }, 0, 0)).toBeCloseTo(1);

      return [...a, ...b, ...low].map((r) => r.levels);
    }

    expect(fit(false)).toEqual(fit(true));
  });
  it("spans gaps between elevated supports without descending into the valley", () => {
    const sections = [8, 4, 3, 4, 9].map((h, i) => ({
      ...row(i * 5, h),
      s: i * 5,
    }));

    solveGrades([{ bridge: true, sections }]);
    expect(sections.map((r) => r.levels[1])).toEqual([8, 8.25, 8.5, 8.75, 9]);
  });
  it("preserves constant grade on uneven spacing and limits the sideways tilt", () => {
    const sections = [row(0, 0), row(1, 0.1), row(5, 0.5)];
    solveGrades([{ sections }]);
    expect(sections[1].levels[1]).toBeCloseTo(0.1);
    expect(stripHeight({ sections }, 3, -3)).toBeCloseTo(0.3 + 3 * 0.055);
  });
  it("fits one plane at a T and bisects the kerbs at a continuation", () => {
    const node = {};
    const a = [row(-4, 3), row(0, 3, node), row(4, 3)];

    const b = [
      { ...row(0, 3, node), dx: 3, dz: 0 },
      { ...row(0, 3), z: 4, dx: 3, dz: 0 },
    ];

    solveGrades([{ sections: a }, { sections: b }]);
    expect(a[1].levels).toEqual([3, 3, 3]);
    expect(b[0].levels).toEqual([3, 3, 3]);

    const turn = {
      arms: [
        { x: -1, z: 0 },
        { x: 0, z: 1 },
      ],
    };

    expect(normal(turn, [-1, 0], [0, 0], 3)).toEqual(
      normal(turn, [0, 0], [0, 1], 3)
    );
  });
});

describe("street asset audit", () => {
  const source = createHash("sha256")
    .update(
      JSON.stringify([
        [1, 80],
        [2, 40],
      ])
    )
    .digest("hex");

  const section = (s: number, x = s) => [x, 0, 0, -30, 100, 100, 100, s, 1];

  function fixture() {
    return [
      { id: 1, lanes: 2, rows: [...section(0), ...section(40)], joins: [] },
      {
        id: 1,
        lanes: 2,
        rows: [...section(40), ...section(80)],
        joins: [1, 1],
      },
      {
        id: 2,
        lanes: 2,
        rows: [...section(0, 80), ...section(40, 120)],
        joins: [0, 1],
      },
    ];
  }

  it("checks the chain in station order, even when tiles arrive backwards", () => {
    const parts = fixture();
    expect(audit(parts.reverse(), source)).toMatchObject({
      joins: 1,
      seams: 1,
      issues: [],
    });
    expect(audit(parts.slice(1), source).issues).toContainEqual(
      expect.objectContaining({ kind: "source coverage" })
    );
  });
  it("detects mismatched tile boundaries, kerbs, lanes and junction levels", () => {
    const parts = fixture();
    parts[1].rows[0]++;
    parts[2].rows[3]--;
    parts[2].rows[5] += 25;
    parts[2].lanes = 3;
    expect(audit(parts, source).issues.map((i) => i.kind)).toEqual(
      expect.arrayContaining([
        "tile seam",
        "kerb seam",
        "lane seam",
        "junction step",
        "crossfall",
      ])
    );
  });
  it("detects a lost bridge tag even if the source length still matches", () => {
    const parts = fixture().map((p) => ({ ...p, bridge: true, deck: true }));
    parts[1].bridge = false;
    expect(audit(parts, source, [1]).issues).toContainEqual(
      expect.objectContaining({ id: 1, kind: "missing bridge deck" })
    );
  });
  it("catches a crest across opposite arms at a three-way junction", () => {
    const parts = fixture();
    const turn = section(40, 80);
    turn[1] = 40;
    parts.push({
      id: 3,
      lanes: 2,
      rows: [...section(0, 80), ...turn],
      joins: [0, 1],
    });
    parts[2].rows[14] += 65;
    const result = audit(parts, source);
    expect(result.through).toBe(1);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ kind: "grade change through junction" })
    );
  });
  it("rejects a sudden lane change even if the end counts match", () => {
    const parts = fixture().map((p, i) => ({
      ...p,
      counts: i === 0 ? [2, 1] : i === 1 ? [1, 2] : [2, 2],
    }));

    expect(audit(parts, source).issues.map((i) => i.kind)).toContain(
      "lane taper"
    );
  });
  it("keeps a pinched hairpin facing up", () => {
    const r = [...section(0), ...section(10)];
    r[11] = 25;
    r[12] = -10;
    const faces = pavement(r, 9);

    const x = [0, 0, 0, -15, 10, 35],
      z = [30, 0, -30, 10, 0, -10];

    expect(faces.length).toBeGreaterThanOrEqual(6);

    for (let j = 0; j < faces.length; j += 3) {
      const [a, b, c] = faces.slice(j, j + 3);
      expect(
        (x[b] - x[a]) * (z[c] - z[a]) - (z[b] - z[a]) * (x[c] - x[a])
      ).toBeLessThan(0);
    }
  });
});
