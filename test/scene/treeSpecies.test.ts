import { describe, expect, it } from "vitest";
import {
  FRAMES,
  frameAxes,
  frameDirection,
} from "../../src/components/scene/trees/impostor";
import {
  FERN,
  KANUKA,
  MAHOE,
  NORFOLK,
  PINE,
  POHUTUKAWA,
  SPECIES,
  STEM_ROOT,
  VARIANTS,
} from "../../src/components/scene/trees/species";
import { leafyTree } from "../../src/components/scene/trees/leafy";
import {
  FOLIAGE_LAYERS,
  FOLIAGE_SIZE,
  barkLayer,
  foliageBytes,
  readFoliage,
  sprayLayer,
} from "../../src/components/scene/trees/foliage";
import { speciesOf } from "../../src/components/scene/trees/speciesOf";
import { groundOf, kindOf } from "../../src/components/scene/trees/manifest";

const details = ["close", "mid", "far", "bake"] as const;

describe("the trees' models", () => {
  it("stand a unit tall inside their kind's girth, at every detail", () => {
    SPECIES.forEach(({ girth, aspect }, kind) => {
      for (let variant = 0; variant < VARIANTS; variant++) {
        for (const detail of details) {
          const { at } = leafyTree(kind, variant, detail);
          let widest = 0;
          let top = -Infinity;
          let bottom = Infinity;

          for (let i = 0; i < at.length; i += 3) {
            widest = Math.max(widest, Math.hypot(at[i], at[i + 2]));
            top = Math.max(top, at[i + 1]);
            bottom = Math.min(bottom, at[i + 1]);
          }

          expect(widest).toBeLessThanOrEqual(girth);
          // The crown's about as wide as the lidar's radius is taken to be.
          expect(widest).toBeGreaterThan(aspect * 0.95);
          expect(top).toBeLessThanOrEqual(1);
          expect(top).toBeGreaterThan(0.92);
          expect(bottom).toBeCloseTo(-STEM_ROOT);
        }
      }
    });
  });

  it("have stems that face outward: a face's own normal agrees with its corners'", () => {
    for (let kind = 0; kind < SPECIES.length; kind++) {
      const { at, facing, index, solid } = leafyTree(kind, 0, "close");
      let agreeing = 0;

      expect(solid).toBeGreaterThan(0);

      expect(solid).toBeLessThan(index.length);

      for (let f = 0; f < solid; f += 3) {
        const [a, b, c] = [index[f], index[f + 1], index[f + 2]];
        const p = (v: number) => [at[v * 3], at[v * 3 + 1], at[v * 3 + 2]];
        const [pa, pb, pc] = [p(a), p(b), p(c)];
        const e1 = pb.map((v, k) => v - pa[k]);
        const e2 = pc.map((v, k) => v - pa[k]);

        const normal = [
          e1[1] * e2[2] - e1[2] * e2[1],
          e1[2] * e2[0] - e1[0] * e2[2],
          e1[0] * e2[1] - e1[1] * e2[0],
        ];

        const along = [a, b, c].reduce(
          (sum, v) =>
            sum +
            normal[0] * facing[v * 3] +
            normal[1] * facing[v * 3 + 1] +
            normal[2] * facing[v * 3 + 2],
          0
        );

        if (along > 0) agreeing++;
      }

      expect(agreeing / (solid / 3)).toBeGreaterThan(0.95);
    }
  });

  it("wear their own kind's leaves and bark", () => {
    for (let kind = 0; kind < SPECIES.length; kind++) {
      const { skin, index, solid } = leafyTree(kind, 1, "close");

      for (let f = 0; f < index.length; f++) {
        const own = f < solid ? barkLayer(kind) : sprayLayer(kind);

        expect(skin[index[f] * 3 + 2]).toBe(own);
      }
    }
  });

  it("are plainer further off", () => {
    for (let kind = 0; kind < SPECIES.length; kind++) {
      const faces = details.map(
        (detail) => leafyTree(kind, 0, detail).index.length / 3
      );

      expect(faces[1]).toBeLessThan(faces[0]);
      expect(faces[2]).toBeLessThan(faces[1]);
      expect(faces[2]).toBeLessThan(faces[0] * 0.7);
      expect(faces[0]).toBeLessThan(4000);
    }
  });
});

describe("a Norfolk Island pine", () => {
  it("has leaf to see on every branch, from both sides and above", () => {
    const { at, index, solid } = leafyTree(NORFOLK, 0, "close");
    const corner = (i: number) => [0, 1, 2].map((k) => at[index[i] * 3 + k]);
    // A branch is four combs of three lengths, two triangles each.
    const branch = 4 * 3 * 2 * 3;
    // All but the leader's.
    const last = index.length - 3 * 2 * 3;
    expect((last - solid) % branch).toBe(0);

    for (let from = solid; from < last; from += branch) {
      const [x, , z] = corner(from + branch - 1);
      const away = Math.hypot(x, z);

      for (const up of [-0.5, 0, 0.5, 1.5]) {
        // Square on to the branch, and `up` from level.
        const eye = [
          (-z / away) * Math.cos(up),
          Math.sin(up),
          (x / away) * Math.cos(up),
        ];

        let seen = 0;
        let whole = 0;

        for (let f = from; f < from + branch; f += 3) {
          const [a, b, c] = [corner(f), corner(f + 1), corner(f + 2)];
          const p = b.map((v, k) => v - a[k]);
          const q = c.map((v, k) => v - a[k]);

          const normal = [
            p[1] * q[2] - p[2] * q[1],
            p[2] * q[0] - p[0] * q[2],
            p[0] * q[1] - p[1] * q[0],
          ];

          whole += Math.hypot(...normal);
          seen += Math.abs(normal.reduce((sum, v, k) => sum + v * eye[k], 0));
        }

        expect(seen / whole).toBeGreaterThan(0.3);
      }
    }
  });

  it("stands its branches in tiers, with sky between the upper ones", () => {
    const { at, index, solid } = leafyTree(NORFOLK, 0, "close");
    const out = new Set<number>();

    // Where there's leaf well out from the trunk, by height.
    for (let f = solid; f < index.length; f++) {
      const v = index[f] * 3;
      const up = at[v + 1];

      if (up > 0.5 && up < 0.9 && Math.hypot(at[v], at[v + 2]) < 0.03)
        out.add(Math.round(up * 200));
    }

    const levels = [...out].sort((a, b) => a - b);

    const gaps = levels.slice(1).filter((up, i) => up - levels[i] > 4);

    expect(gaps.length).toBeGreaterThanOrEqual(4);
  });
});

describe("the leaves' and barks' pictures", () => {
  it("hold a spray with sky round it, and bark all over", () => {
    const bytes = foliageBytes();
    const texels = FOLIAGE_SIZE * FOLIAGE_SIZE;

    expect(bytes).toHaveLength(FOLIAGE_LAYERS * texels * 2);

    for (let kind = 0; kind < SPECIES.length; kind++) {
      const covered = (layer: number) => {
        let sum = 0;

        for (let i = 0; i < texels; i++) {
          sum += bytes[(layer * texels + i) * 2 + 1] > 127 ? 1 : 0;
        }

        return sum / texels;
      };

      expect(covered(sprayLayer(kind))).toBeGreaterThan(0.12);
      expect(covered(sprayLayer(kind))).toBeLessThan(0.7);
      expect(covered(barkLayer(kind))).toBe(1);
      expect(readFoliage(barkLayer(kind), 0.3, 0.3, 0)[1]).toBe(1);
      // Clear at the top corners, where no spray reaches.
      expect(readFoliage(sprayLayer(kind), 0.02, 0.99, 0)[1]).toBe(0);
    }
  });
});

describe("a tree's kind", () => {
  it("follows its proportions", () => {
    const kinds = (height: number, radius: number) => {
      const found = new Set<number>();

      for (let x = 0; x < 200; x++) {
        found.add(speciesOf(x * 311, x * 97 + 5, height, radius).kind);
      }

      return [...found];
    };

    expect(kinds(30, 4)).toEqual([PINE]);
    expect(kinds(8, 8)).toEqual([POHUTUKAWA]);
    expect(kinds(10, 3.6)).toEqual([MAHOE]);
  });

  it("is the one the build decided, where it did", () => {
    // A tall, narrow tree the build found on kānuka land.
    expect(speciesOf(311, 5, 30, 4, KANUKA).kind).toBe(KANUKA);
    expect(speciesOf(311, 5, 30, 4, null).kind).toBe(PINE);
    // The shape's the tree's own either way.
    expect(speciesOf(311, 5, 30, 4, NORFOLK).variant).toBe(
      speciesOf(311, 5, 30, 4).variant
    );
  });

  it("and the ground under it share the record's ground word", () => {
    const encoding = {
      ground: { offset: 8, scale: 4 },
      heightStep: 0.25,
      radiusStep: 0.1,
      kindBits: 4,
    };

    const word = (FERN << 12) | Math.round((212.25 + 8) * 4);

    expect(kindOf(word, encoding)).toBe(FERN);
    expect(groundOf(word, encoding)).toBeCloseTo(212.25);

    // Tiles from before the build stored kinds: the whole word's the ground.
    const plain = {
      ground: { offset: 1000, scale: 32 },
      heightStep: 0.25,
      radiusStep: 0.1,
    };

    expect(kindOf(40_000, plain)).toBeNull();
    expect(groundOf(40_000, plain)).toBeCloseTo(250);
  });

  it("comes in every shape", () => {
    const shapes = new Set<number>();

    for (let x = 0; x < 200; x++) {
      shapes.add(speciesOf(x * 311, x * 97 + 5, 10, 4).variant);
    }

    expect([...shapes].sort()).toEqual(
      Array.from({ length: VARIANTS }, (_, i) => i)
    );
  });
});

describe("the impostors' atlas", () => {
  it("looks from the horizon round its edge and from above in the middle", () => {
    for (let i = 0; i < FRAMES; i++) {
      expect(frameDirection(i, 0)[1]).toBeCloseTo(0);
      expect(frameDirection(0, i)[1]).toBeCloseTo(0);
      expect(Math.hypot(...frameDirection(i, 3))).toBeCloseTo(1);
    }

    expect(frameDirection(3, 3)[1]).toBeGreaterThan(0.95);
  });

  it("frames a tree by its height side on and its girth from above", () => {
    expect(frameAxes([1, 0, 0], 0.4).half).toBeCloseTo(0.5);
    expect(frameAxes([0, 1, 0], 0.4).half).toBeCloseTo(0.4);

    const { right, up } = frameAxes(frameDirection(2, 5), 0.4);
    const toward = frameDirection(2, 5);
    expect(right[0] * up[0] + right[1] * up[1] + right[2] * up[2]).toBeCloseTo(
      0
    );
    // Across, up and toward the eye, right-handed.
    expect(
      (right[1] * up[2] - right[2] * up[1]) * toward[0] +
        (right[2] * up[0] - right[0] * up[2]) * toward[1] +
        (right[0] * up[1] - right[1] * up[0]) * toward[2]
    ).toBeCloseTo(1);
  });
});
