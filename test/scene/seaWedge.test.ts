import { describe, expect, it } from "vitest";
import {
  createSurfaceGeometry,
  joined,
} from "../../src/components/scene/ocean/surfaceGeometry";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import {
  hiddenRadius,
  nearestSea,
  nearestWater,
  seaInView,
  seaWedge,
  wedgeSlices,
} from "../../src/components/scene/ocean/seaWedge";

// The wedge of the sea's disc that's drawn: it has to take in every point
// of the sea the view does, wherever the waves have carried it from.

const SEGMENTS = 384;
const LEVEL = 0.4;

/** The sea's drawn out to here, m. */
const FAR = 240000;

/** As far as a wave carries a point of the sea sideways, m, and then some. */
const CARRIED = 10;

function view(
  [x, y, z]: number[],
  [tx, ty, tz]: number[],
  fov = 35,
  aspect = 1.6
) {
  const camera = new PerspectiveCamera(fov, aspect, 5, 300000);

  camera.position.set(x, y, z);
  camera.lookAt(tx, ty, tz);
  camera.updateMatrixWorld();

  return camera;
}

/** Whether slice `s` of the disc is among those drawn. */
function drawn(slices: { start: number; count: number }, s: number) {
  const on = (((s - slices.start) % SEGMENTS) + SEGMENTS) % SEGMENTS;

  return on < slices.count;
}

/** The same numbers every run. */
function random(seed: number) {
  let state = seed;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;

    return state / 4294967296;
  };
}

describe("seaWedge", () => {
  it("is the whole disc looking straight down, or from low over the water", () => {
    const down = view([0, 600, 0], [1, 0, 0]);
    const low = view([0, 8, 0], [500, 2, 100]);

    for (const camera of [down, low]) {
      expect(wedgeSlices(seaWedge(camera, LEVEL), SEGMENTS)).toEqual({
        start: 0,
        count: SEGMENTS,
      });
    }
  });

  it("is nothing looking up from well above it", () => {
    const up = view([0, 300, 0], [1000, 900, 200]);

    expect(seaWedge(up, LEVEL)).toBeNull();
    expect(wedgeSlices(null, SEGMENTS).count).toBe(0);
  });

  it("is a part of the disc looking out over it", () => {
    const out = view([1200, 170, -400], [300, 20, 500]);
    const { count } = wedgeSlices(seaWedge(out, LEVEL), SEGMENTS);

    expect(count).toBeGreaterThan(SEGMENTS / 8);
    expect(count).toBeLessThan(SEGMENTS / 2);
  });

  it("takes in every point of the sea a view does, wherever it looks from", () => {
    const next = random(7);
    const ray = new Vector3();
    let seen = 0;

    for (let i = 0; i < 400; i++) {
      const height = 25 + next() ** 3 * 4000;
      const heading = next() * Math.PI * 2;
      // From straight down to a little above level.
      const pitch = -Math.PI / 2 + next() * (Math.PI / 2 + 0.3);
      const eye = [(next() - 0.5) * 40000, height, (next() - 0.5) * 40000];

      const camera = view(
        eye,
        [
          eye[0] + Math.cos(heading) * Math.cos(pitch),
          eye[1] + Math.sin(pitch),
          eye[2] + Math.sin(heading) * Math.cos(pitch),
        ],
        10 + next() * 50,
        0.45 + next() * 1.9
      );

      const slices = wedgeSlices(seaWedge(camera, LEVEL), SEGMENTS);
      const hidden = hiddenRadius(camera, LEVEL, CARRIED);

      for (let j = 0; j < 60; j++) {
        // Through a point of the screen, down to the sea.
        ray
          .set(next() * 2 - 1, next() * 2 - 1, 0.5)
          .unproject(camera)
          .sub(camera.position);

        if (ray.y >= 0) continue;

        const t = (LEVEL - eye[1]) / ray.y;
        const along = Math.hypot(ray.x, ray.z) * t;

        if (along > FAR) continue;

        // Where the point seen there was before the waves carried it.
        const way = next() * Math.PI * 2;
        const x = ray.x * t + Math.cos(way) * CARRIED;
        const z = ray.z * t + Math.sin(way) * CARRIED;
        const turn = Math.atan2(z, x) / ((2 * Math.PI) / SEGMENTS);

        // At the crest the ray hits the sea closer to the eye. Even
        // with the full horizontal drift it cannot hit a culled ring.
        const crest = (along * (height - LEVEL - CARRIED)) / (height - LEVEL);
        expect(hidden).toBeLessThanOrEqual(Math.max(0, crest - CARRIED) + 1e-6);

        seen++;
        expect(drawn(slices, Math.floor(turn))).toBe(true);
      }
    }

    expect(seen).toBeGreaterThan(5000);
  });
});

describe("seaInView", () => {
  /** Says there's no sea anywhere, and keeps the boxes it was asked of. */
  function dry() {
    const asked: number[][] = [];

    return {
      asked,
      within: (...box: number[]) => {
        asked.push(box);

        return false;
      },
    };
  }

  it("takes a view out to the horizon to have sea in it, unasked", () => {
    const { asked, within } = dry();
    const out = view([1200, 170, -400], [300, 20, 500]);

    expect(seaInView(out, LEVEL, within)).toBe(true);
    expect(asked).toEqual([]);
  });

  it("takes a view from low over the water to, unasked", () => {
    const { asked, within } = dry();
    const low = view([0, 8, 0], [10, 0, 3]);

    expect(seaInView(low, LEVEL, within)).toBe(true);
    expect(asked).toEqual([]);
  });

  it("asks of the ground a view down takes in, and goes by the answer", () => {
    const { asked, within } = dry();
    const down = view([5000, 800, -3000], [5200, 0, -2900]);

    expect(seaInView(down, LEVEL, within)).toBe(false);
    expect(seaInView(down, LEVEL, () => true)).toBe(true);

    const [[x0, z0, x1, z1]] = asked;
    const next = random(3);
    const ray = new Vector3();

    // Every point of the sea's level on screen is in the box asked of.
    for (let i = 0; i < 200; i++) {
      ray
        .set(next() * 2 - 1, next() * 2 - 1, 0.5)
        .unproject(down)
        .sub(down.position);

      const t = (LEVEL - down.position.y) / ray.y;
      const x = down.position.x + ray.x * t;
      const z = down.position.z + ray.z * t;

      expect(x).toBeGreaterThan(x0);
      expect(x).toBeLessThan(x1);
      expect(z).toBeGreaterThan(z0);
      expect(z).toBeLessThan(z1);
    }

    // And it's no vast box: a view from 800 m up is a kilometre or two.
    expect(x1 - x0).toBeLessThan(3000);
    expect(z1 - z0).toBeLessThan(3000);
  });
});

describe("nearestSea", () => {
  const out = view([1200, 170, -400], [300, 20, 500]);

  it("is as near as the water could be with sea all about", () => {
    const all = nearestSea(out, LEVEL, () => true);
    expect(all).toBeCloseTo(nearestWater(out, LEVEL, 15), -2);
  });

  it("never passes over a shore, wherever it lies in the view", () => {
    const next = random(11);
    const ray = new Vector3();
    let further = 0;

    for (let i = 0; i < 300; i++) {
      const height = 40 + next() ** 2 * 900;
      const heading = next() * Math.PI * 2;
      const eye = [(next() - 0.5) * 9000, height, (next() - 0.5) * 9000];

      const camera = view(eye, [
        eye[0] + Math.cos(heading) * 1000,
        eye[1] - next() * 400,
        eye[2] + Math.sin(heading) * 1000,
      ]);

      // One pool of sea a metre across, somewhere on the screen.
      ray
        .set(next() * 2 - 1, next() * 2 - 1, 0.5)
        .unproject(camera)
        .sub(camera.position);

      if (ray.y >= 0) continue;
      const t = (LEVEL - height) / ray.y;
      const [x, z] = [eye[0] + ray.x * t, eye[2] + ray.z * t];
      const metres = ray.length() * t;

      if (metres > 15000) continue;

      const near = nearestSea(
        camera,
        LEVEL,
        (x0, z0, x1, z1) => x > x0 && x < x1 && z > z0 && z < z1
      );

      expect(near).toBeLessThanOrEqual(metres + 1e-6);

      if (near > nearestWater(camera, LEVEL, 15) * 1.5) further++;
    }

    // And it's worth the looking.
    expect(further).toBeGreaterThan(50);
  });
});

describe("wedgeSlices", () => {
  it("runs on round past the last slice", () => {
    const step = (2 * Math.PI) / SEGMENTS;
    const slices = wedgeSlices({ centre: 0, half: step * 10 }, SEGMENTS);

    expect(slices).toEqual({ start: SEGMENTS - 11, count: 22 });
    expect(drawn(slices, SEGMENTS - 3)).toBe(true);
    expect(drawn(slices, 4)).toBe(true);
    expect(drawn(slices, 40)).toBe(false);
  });

  it("is every slice once a wedge is as wide as the disc", () => {
    expect(wedgeSlices({ centre: 2, half: Math.PI }, SEGMENTS)).toEqual({
      start: 0,
      count: SEGMENTS,
    });
  });
});

it("draws the same oriented triangles across the seam, skipping only fully hidden rings", () => {
  const segments = 48;
  const direct = createSurfaceGeometry(segments, "direct");
  const indirect = createSurfaceGeometry(segments, "indirect");
  const g = indirect.geometry;
  const positions = g.getAttribute("position");
  const rings = positions.count / (segments + 1);
  expect(positions.array).toEqual(direct.geometry.attributes.position.array);
  expect(Array.from(positions.array.slice(-rings * 3))).toEqual(
    Array.from(positions.array.slice(0, rings * 3))
  );
  expect(g.index!.count).toBeLessThan(direct.geometry.index!.count / 3);
  const distances = Array.from({ length: rings }, (_, i) => positions.getX(i));

  for (const [start, count, hidden] of [
    [0, 48, 0],
    [44, 24, 0],
    [33, 38, 113],
    [47, 2, 0],
    [1, 1, FAR + 1],
    [0, 0, 0],
  ]) {
    direct.draw(start, count);
    indirect.draw(start, count, hidden);
    const { drawRange, index } = direct.geometry;
    const triangles = new Set<string>();

    for (
      let i = drawRange.start;
      i < drawRange.start + drawRange.count;
      i += 3
    ) {
      const a = index!.getX(i),
        b = index!.getX(i + 1),
        c = index!.getX(i + 2);

      if (distances[c % rings] >= hidden) triangles.add([a, b, c].join());
    }

    if (!Array.isArray(g.indirectOffset)) throw new Error("Expected draw list");
    const args = g.indirect!.array;

    for (const offset of g.indirectOffset) {
      const [size, copies, first, base] = args.slice(
        offset / 4,
        offset / 4 + 4
      );

      expect(copies).toBe(1);

      for (let i = first; i < first + size; i += 3) {
        const triangle = [0, 1, 2]
          .map((k) => g.index!.getX(i + k) + base)
          .join();

        if (!triangles.delete(triangle))
          throw new Error("Unexpected triangle " + triangle);
      }
    }

    expect(triangles.size).toBe(0);
  }

  const high = view([0, 554, 0], [1100, 150, 750]);
  expect(hiddenRadius(high, LEVEL, 50)).toBeGreaterThan(500);
  expect(hiddenRadius(high, LEVEL, 600)).toBe(0);
});

describe("the sea's rings, joined further off", () => {
  const segments = 96;
  const { geometry, draw } = createSurfaceGeometry(segments, "indirect");
  const positions = geometry.getAttribute("position");
  const rings = positions.count / (segments + 1);

  /** Every edge drawn, by its two vertices, and which way each is run. */
  const edges = (...args: Parameters<typeof draw>) => {
    draw(...args);
    const runs = new Map<string, number>();
    const { array } = geometry.indirect!;

    if (!Array.isArray(geometry.indirectOffset)) throw new Error("No list");

    for (const offset of geometry.indirectOffset) {
      const [size, , first, base] = array.slice(offset / 4, offset / 4 + 4);

      for (let i = first; i < first + size; i += 3) {
        const at = [0, 1, 2].map((k) => geometry.index!.getX(i + k) + base);

        // The middle is one point and the last slice's far side is the
        // first's near one, each kept many times over.
        const places = at.map((v) =>
          v % rings === 0 ? 0 : v % (segments * rings)
        );

        for (let k = 0; k < 3; k++) {
          const [a, b] = [places[k], places[(k + 1) % 3]];
          runs.set(`${a},${b}`, (runs.get(`${a},${b}`) ?? 0) + 1);
        }
      }
    }

    return runs;
  };

  const seen = { height: 250, pixel: 0.0007, waves: 0.6 };

  it("leaves no crack, whichever are joined", () => {
    for (const height of [5, 60, 250, 900, 4000]) {
      const runs = edges(0, segments, 0, { ...seen, height });
      const rim = rings - 1;

      for (const [edge, count] of runs) {
        const [a, b] = edge.split(",").map(Number);
        expect(count).toBe(1);

        // Shared with one other triangle, run the other way, but at the rim.
        if (a % rings === rim && b % rings === rim) continue;
        expect(runs.get(`${b},${a}`)).toBe(1);
      }
    }
  });

  it("draws a third fewer triangles from the air, and all where waves show", () => {
    const sea = createSurfaceGeometry(384, "indirect");

    const count = (from?: typeof seen) => {
      sea.draw(0, 80, 0, from);
      const { indirect, indirectOffset } = sea.geometry;

      if (!Array.isArray(indirectOffset)) throw new Error("No list");

      return indirectOffset.reduce(
        (sum, at) => sum + indirect!.array[at / 4],
        0
      );
    };

    expect(count(seen)).toBeLessThan(count() * 0.65);
    expect(count({ ...seen, waves: Infinity })).toBe(count());
  });

  it("joins none where the waves show or a cell's already tall", () => {
    expect(joined(800, 13, seen)).toBe(0);
    expect(joined(1000, 16, { ...seen, height: 900 })).toBe(0);
    expect(joined(5000, 82, seen)).toBeGreaterThan(0);
    expect(joined(5000, 82, { ...seen, waves: 4 })).toBe(0);
  });
});

it("never puts the nearest water in view further off than it is", () => {
  const level = new Vector3();
  const next = random(11);

  for (let i = 0; i < 200; i++) {
    const height = 5 + next() * 900;

    const camera = view(
      [0, height, 0],
      [1000 * next() + 50, height * next() * 1.5 - 100, 1000 * next() - 500]
    );

    const nearest = nearestWater(camera, LEVEL, 2);

    expect(nearest).toBeGreaterThanOrEqual(Math.max(height - LEVEL - 2, 0));

    // The water met along rays through the bottom of the frame.
    for (let x = -1; x <= 1; x += 0.25) {
      const ray = level
        .set(x, -1, 0.5)
        .unproject(camera)
        .sub(camera.position)
        .normalize();

      if (ray.y >= 0) continue;
      expect((height - LEVEL) / -ray.y).toBeGreaterThanOrEqual(nearest);
    }
  }

  expect(nearestWater(view([0, 1, 0], [100, 0, 0]), LEVEL, 2)).toBe(0);
});
