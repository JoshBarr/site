import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { towerReach, wireReach } from "../../src/components/scene/power/lod";
import {
  type Ball,
  CELL,
  cellSeen,
  intoCells,
  lookFrom,
} from "../../src/components/scene/power/cells";

// The towers and wires drawn by the squares of the map they stand in: a
// square has to be drawn whenever any of its things may be in view.

/** The same numbers every run. */
function random(seed: number) {
  let state = seed;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;

    return state / 4294967296;
  };
}

/** Things scattered over 30 km of hills, each some tens of metres across. */
function scattered(count: number, seed = 5): Ball[] {
  const next = random(seed);

  return Array.from({ length: count }, () => ({
    x: (next() - 0.5) * 30000,
    y: next() * 400,
    z: (next() - 0.5) * 30000,
    radius: 20 + next() * 150,
  }));
}

function view([x, y, z]: number[], [tx, ty, tz]: number[], fov = 35) {
  const camera = new PerspectiveCamera(fov, 1.6, 5, 300000);

  camera.position.set(x, y, z);
  camera.lookAt(tx, ty, tz);
  camera.updateMatrixWorld();

  return camera;
}

describe("intoCells", () => {
  const balls = scattered(500);
  const { order, cells } = intoCells(balls);

  it("gives every thing one place, a square's together", () => {
    expect([...order].sort((a, b) => a - b)).toEqual(balls.map((_, i) => i));
    expect(cells.reduce((sum, cell) => sum + cell.count, 0)).toBe(500);

    let next = 0;

    for (const cell of cells) {
      expect(cell.first).toBe(next);
      next += cell.count;

      const squares = new Set(
        order
          .slice(cell.first, cell.first + cell.count)
          .map(
            (i) =>
              `${Math.floor(balls[i].x / CELL)},${Math.floor(balls[i].z / CELL)}`
          )
      );

      expect(squares.size).toBe(1);
    }
  });

  it("puts a ball round all of each square's things", () => {
    for (const cell of cells) {
      for (const i of order.slice(cell.first, cell.first + cell.count)) {
        const { x, y, z, radius } = balls[i];
        const off = cell.centre.distanceTo(new Vector3(x, y, z));

        expect(off + radius).toBeLessThanOrEqual(cell.radius + 1e-6);
      }
    }
  });
});

describe("cellSeen", () => {
  const balls = scattered(800, 11);
  const { order, cells } = intoCells(balls);

  it("keeps glowing towers and faint live spans while capping rail overhead", () => {
    const camera = view([0, 0, 0], [1, 0, 0]);
    const eye = lookFrom(camera);

    const cell = {
      first: 0,
      count: 1,
      centre: new Vector3(4100, 0, 0),
      radius: 100,
    };

    expect(cellSeen(cell, 400, eye, towerReach(28, 1000, false))).toBe(true);
    expect(cellSeen(cell, 400, eye, towerReach(27, 1000, false))).toBe(false);
    expect(towerReach(27, 1000, true)).toBe(Infinity);
    expect(wireReach(0.036, 1000, false, false)).toBeCloseTo(800);
    expect(wireReach(0.036, 1000, false, true)).toBeCloseTo(4500);
    expect(wireReach(0.036, 1000, true, true)).toBeCloseTo(800);
    expect(wireReach(0.036, 4000, true, false)).toBe(2200);
  });

  it("is true of the square of anything on screen, and not of every square", () => {
    const next = random(3);
    const at = new Vector3();
    let seen = 0;
    let left = 0;

    for (let i = 0; i < 40; i++) {
      const eye = [
        (next() - 0.5) * 20000,
        150 + next() * 2000,
        (next() - 0.5) * 20000,
      ];

      const heading = next() * Math.PI * 2;

      const camera = view(eye, [
        eye[0] + Math.cos(heading) * 1000,
        eye[1] - 100 - next() * 800,
        eye[2] + Math.sin(heading) * 1000,
      ]);

      lookFrom(camera);

      for (const cell of cells) {
        const drawn = cellSeen(cell, 0);

        if (!drawn) left++;

        for (const b of order.slice(cell.first, cell.first + cell.count)) {
          at.set(balls[b].x, balls[b].y, balls[b].z).project(camera);

          if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1 || Math.abs(at.z) > 1) {
            continue;
          }

          seen++;
          expect(drawn).toBe(true);
        }
      }
    }

    expect(seen).toBeGreaterThan(1000);
    expect(left).toBeGreaterThan((cells.length * 40) / 2);
  });

  it("leaves out a square in view that's past its reach", () => {
    const camera = view([0, 300, 0], [5000, 100, 0]);
    const eye = lookFrom(camera);

    const cell = {
      first: 0,
      count: 1,
      centre: new Vector3(6000, 100, 0),
      radius: 500,
    };

    expect(cellSeen(cell, 0)).toBe(true);
    expect(cellSeen(cell, 0, eye, 6000)).toBe(true);
    // Its nearest point's 5.5 km off.
    expect(cellSeen(cell, 0, eye, 5400)).toBe(false);
  });

  it("takes a square just out of view with a margin as wide as it's out by", () => {
    const camera = view([0, 300, 0], [5000, 300, 0], 30);

    lookFrom(camera);

    // Behind the camera.
    const cell = {
      first: 0,
      count: 1,
      centre: new Vector3(-400, 300, 0),
      radius: 100,
    };

    expect(cellSeen(cell, 0)).toBe(false);
    expect(cellSeen(cell, 400)).toBe(true);
  });
});
