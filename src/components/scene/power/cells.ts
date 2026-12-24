import { type Camera, Frustum, Matrix4, Sphere, Vector3 } from "three/webgpu";

// The grid's towers and wires are instances placed in the shader, their
// meshes without bounds to cull them by: every one was drawn wherever the
// camera looked, 672 towers and 3,780 wires, 209,000 vertices a frame, of
// which a view of the city takes in a fifth. So a mesh's instances are kept
// in the order of the squares of the map they stand in, and a frame draws
// the squares the view takes in: an indirect draw a square (../multiDraw.ts).

/** The squares are this far across, m. */
export const CELL = 2000;

/** What's sorted: a ball round each thing, in the world. */
export interface Ball {
  x: number;
  y: number;
  z: number;
  radius: number;
}

/** A square's things: `count` of them from `first`, in the sorted order. */
export interface Cell {
  first: number;
  count: number;
  /** A ball round all of them. */
  centre: Vector3;
  radius: number;
}

/**
 * Sorts things into squares of the map `size` m across by where each one's
 * `balls` entry is centred. `order` is which of them goes at each place
 * (square after square), and `cells` each square's run of places.
 */
export function intoCells(balls: Ball[], size = CELL) {
  const squares = new Map<string, number[]>();

  balls.forEach(({ x, z }, i) => {
    const key = `${Math.floor(x / size)},${Math.floor(z / size)}`;
    const square = squares.get(key);

    if (square) square.push(i);
    else squares.set(key, [i]);
  });

  const order: number[] = [];
  const cells: Cell[] = [];

  for (const square of squares.values()) {
    const centre = new Vector3();

    for (const i of square) {
      centre.x += balls[i].x / square.length;
      centre.y += balls[i].y / square.length;
      centre.z += balls[i].z / square.length;
    }

    const radius = Math.max(
      ...square.map((i) => {
        const { x, y, z, radius } = balls[i];

        return Math.hypot(x - centre.x, y - centre.y, z - centre.z) + radius;
      })
    );

    cells.push({ first: order.length, count: square.length, centre, radius });
    order.push(...square);
  }

  return { order, cells };
}

/**
 * `on` false, every square's taken to be seen: for the cost table to
 * switch (scripts/perf/cost.mjs).
 */
export const culling = { on: true };

const frustum = new Frustum();
const matrix = new Matrix4();
const ball = new Sphere();

/**
 * `camera`'s view as it stands (its matrices current), to ask `cellSeen` of
 * until the next call.
 */
export function lookFrom(camera: Camera) {
  frustum.setFromProjectionMatrix(
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    camera.coordinateSystem
  );

  return camera.position;
}

/**
 * Whether any of `cell` may be in the view last looked from, taken `margin`
 * m wider all round (a tower's shadow reaches into a view it stands out
 * of), and, with `reach`, no farther than that from `eye`, m.
 */
export function cellSeen(
  cell: Pick<Cell, "centre" | "radius">,
  margin: number,
  eye?: Vector3,
  reach = Infinity
) {
  if (!culling.on) return true;

  ball.center.copy(cell.centre);
  ball.radius = cell.radius + margin;

  if (!frustum.intersectsSphere(ball)) return false;

  return !eye || eye.distanceTo(cell.centre) - cell.radius <= reach;
}
