import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { afterEach, expect, it, vi } from "vitest";
import { earthDropAt } from "../../src/components/scene/farland/air";
import { drawWireframe } from "../../src/components/scene/terrain/wireframe";

afterEach(() => vi.unstubAllGlobals());

function drawing() {
  const camera = new PerspectiveCamera(50, 2, 5, 250000);
  camera.position.set(0, 900, 0);
  camera.lookAt(0, 150, -5000);
  camera.updateMatrixWorld();

  const triangle = vi.fn();

  class Path {
    x = NaN;
    y = NaN;
    verticals: [number, number][] = [];
    moveTo(x: number, y: number) {
      this.x = x;
      this.y = y;
    }
    lineTo(x: number, y: number) {
      if (x === 400 && this.x === x) {
        this.verticals.push([Math.min(this.y, y), Math.max(this.y, y)]);
      }

      this.moveTo(x, y);
    }
    closePath() {
      triangle(this);
    }
  }

  vi.stubGlobal("Path2D", Path);
  const fill = vi.fn();
  const clear = vi.fn();
  const stroke = vi.fn<(path: Path) => void>();

  const ctx: Pick<CanvasRenderingContext2D, "fillRect" | "stroke" | "fill"> & {
    canvas: { width: number; height: number };
  } = {
    canvas: { width: 800, height: 400 },
    fillRect: clear,
    stroke(path?: Path2D) {
      if (path instanceof Path) stroke(path);
    },
    fill,
  };

  // SAFETY: the drawing only reads the canvas size and uses the mocked methods.
  return {
    ctx: ctx as CanvasRenderingContext2D,
    camera,
    fill,
    clear,
    stroke,
    triangle,
  };
}

const hills = {
  rootSize: 65536,
  positions: new Float32Array([
    -1000, 0, -60000, 1000, 0, -60000, 0, 1000, -62000,
  ]),
  indices: new Uint16Array([0, 1, 2]),
};

it("strokes the South Island before the local terrain", () => {
  const { ctx, camera, stroke, triangle } = drawing();
  const rows = drawWireframe(ctx, camera, () => 100, [hills]);
  rows.next();
  expect(triangle).toHaveBeenCalledOnce();
  expect(stroke).toHaveBeenLastCalledWith(triangle.mock.calls[0][0]);
  expect([...rows].at(-1)).toBe(1);
});

it("joins the centre water column from the far shore to the foreground", () => {
  const { ctx, camera, stroke } = drawing();
  const drop = earthDropAt(0, -60000, camera.position, hills.rootSize);
  const shore = new Vector3(0, -drop, -60000).project(camera);
  const rows = drawWireframe(ctx, camera, () => 0, [hills]);
  rows.next();
  const [[sea]] = stroke.mock.calls;
  expect(sea.verticals[0][0]).toBeLessThan(
    ((1 - shore.y) * ctx.canvas.height) / 2
  );
  expect([...rows].at(-1)).toBe(1);

  const segments = stroke.mock.calls.flatMap(([path]) => path.verticals);
  let bottom = segments[0][0];

  for (const [from, to] of segments) {
    expect(from).toBeCloseTo(bottom);
    expect(to).toBeGreaterThan(from);
    bottom = to;
  }

  expect(bottom).toBeCloseTo(ctx.canvas.height);
});

it("starts directly on the terrain when the South Island is behind us", () => {
  const { ctx, camera, triangle } = drawing();
  camera.lookAt(0, 150, 5000);
  camera.updateMatrixWorld();
  const rows = [...drawWireframe(ctx, camera, () => 100, [hills])];
  expect(triangle).not.toHaveBeenCalled();
  expect(rows).toEqual([...drawWireframe(ctx, camera, () => 100)]);
});

it("traces one ridge at a time from the far hills towards the camera", () => {
  const { ctx, camera, fill, clear } = drawing();
  let distance = Infinity;

  const rows = drawWireframe(ctx, camera, (_, z) => {
    distance = -z;

    return 100;
  });

  expect(fill).not.toHaveBeenCalled();
  let previous = Infinity;
  let progress = -1;

  for (const fraction of rows) {
    expect(fraction).toBeGreaterThan(progress);
    expect(distance).toBeLessThan(previous);
    expect(distance).toBeGreaterThan(0);
    previous = distance;
    progress = fraction;
  }

  expect(progress).toBe(1);
  expect(fill.mock.calls.length).toBeGreaterThan(1);
  expect(clear).toHaveBeenCalledTimes(1);
});
