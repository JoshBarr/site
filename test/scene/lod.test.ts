import { MeshoptSimplifier } from "meshoptimizer";
import { type BufferGeometry, PlaneGeometry } from "three/webgpu";
import { beforeAll, expect, it } from "vitest";
import { reduced, reducedGround } from "../../scripts/models/lod";

beforeAll(() => MeshoptSimplifier.ready);

/** 120 m of ground that rolls a little, and has a low rise in it. */
function ground() {
  const shape = new PlaneGeometry(120, 120, 60, 60).rotateX(-Math.PI / 2);
  const at = shape.getAttribute("position");

  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const rise = 0.3 * Math.exp(-((x - z / 3) ** 2) / 40);
    at.setY(i, 5 + 0.03 * Math.sin(x / 5) * Math.cos(z / 7) + rise);
  }

  shape.deleteAttribute("uv");
  shape.deleteAttribute("normal");

  return shape;
}

/** How far it's under where it was at any of its old corners, at most, m. */
function sunk(shape: BufferGeometry, thin: BufferGeometry) {
  const at = thin.getAttribute("position").array;
  const index = thin.index!.array;
  const was = shape.getAttribute("position");
  let most = 0;

  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map((i) => {
      const from = index[k + i] * 3;

      return [at[from], at[from + 1], at[from + 2]];
    });

    // Seen from above, one that's on its edge has nothing under it.
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);

    if (!area) continue;

    for (let i = 0; i < was.count; i++) {
      const [x, z] = [was.getX(i) - a[0], was.getZ(i) - a[2]];
      const q = (x * (c[2] - a[2]) - z * (c[0] - a[0])) / area;
      const r = ((b[0] - a[0]) * z - (b[2] - a[2]) * x) / area;

      if (q < 0 || r < 0 || q + r > 1) continue;
      const y = a[1] * (1 - q - r) + b[1] * q + c[1] * r;
      most = Math.max(most, was.getY(i) - y);
    }
  }

  return most;
}

it("thins what's laid on the ground without the ground coming through", () => {
  const shape = ground();
  const count = shape.index!.count;
  expect(sunk(shape, reduced(shape, 0.06))).toBeGreaterThan(0.04);
  const thin = reducedGround(shape, 0.06, 0.03);
  expect(thin.index!.count).toBeLessThan(count * 0.8);
  expect(sunk(shape, thin)).toBeLessThan(0.031);
});
