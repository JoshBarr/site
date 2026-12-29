import { beforeAll, describe, expect, it } from "vitest";
import { MeshoptSimplifier } from "meshoptimizer";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  BoxGeometry,
  BufferAttribute,
  Triangle,
  Vector3,
  type BufferGeometry,
} from "three/webgpu";
import { plainer } from "../../scripts/models/plainer";

/** A grey block, `size` m, with its middle at `at`. */
function block(
  size: [number, number, number],
  at: [number, number, number],
  grey: number,
  lit = 0
) {
  const shape = new BoxGeometry(...size).toNonIndexed().translate(...at);
  const { count } = shape.getAttribute("position");

  const fill = (v: number) =>
    new BufferAttribute(new Float32Array(3 * count).fill(v), 3);

  shape.deleteAttribute("uv");
  shape.setAttribute("color", fill(grey));
  shape.setAttribute("glow", fill(lit));

  return shape;
}

const triangles = (shape: BufferGeometry) => shape.index!.count / 3;

interface Face {
  area: number;
  z: number;
  grey: number;
  lit: number;
}

/** Each triangle facing +z: its area, how far out it is, its tone and glow. */
function front(shape: BufferGeometry) {
  const place = shape.getAttribute("position");
  const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
  const triangle = new Triangle(...corners);
  const facing = new Vector3();
  const found: Face[] = [];

  for (let i = 0; i < shape.index!.count; i += 3) {
    const at = shape.index!.getX(i);
    corners.forEach((corner, j) =>
      corner.fromBufferAttribute(place, shape.index!.getX(i + j))
    );

    if (triangle.getNormal(facing).z < 0.9) continue;
    found.push({
      area: triangle.getArea(),
      z: corners[0].z,
      grey: shape.getAttribute("color").getX(at),
      lit: shape.getAttribute("glow").getX(at),
    });
  }

  return found;
}

const area = (faces: Face[]) => faces.reduce((sum, face) => sum + face.area, 0);

beforeAll(() => MeshoptSimplifier.ready);

describe("a simpler building", () => {
  const wall = block([10, 4, 1], [0, 0, 0], 0.2);

  const ribs = Array.from({ length: 24 }, (_, i) =>
    block([0.06, 4, 0.05], [-4.6 + i * 0.4, 0, 0.525], 0.8)
  );

  const ribbed = mergeGeometries([wall, ...ribs]);

  it("goes without what's narrower than the limit", () => {
    const plain = plainer(ribbed, 0.1);
    expect(triangles(plain)).toBe(12);

    // From nearer the ribs stay, all but their ends.
    expect(triangles(plainer(ribbed, 0.03))).toBe(12 + 24 * 8);
  });

  it("leaves the rest just where it was", () => {
    const faces = front(plainer(ribbed, 0.1));
    expect(area(faces)).toBeCloseTo(40, 3);

    for (const { z } of faces) expect(z).toBeCloseTo(0.5, 5);
  });

  it("is as pale as it was with them", () => {
    const [{ grey }] = front(plainer(ribbed, 0.1));

    // 15% of the wall is ribs, a little more seen from one side.
    expect(grey).toBeGreaterThan(0.2 + 0.6 * 0.14);
    expect(grey).toBeLessThan(0.2 + 0.6 * 0.3);
  });

  it("is as brightly lit at night as it was with them", () => {
    const lamps = ribs.map((_, i) =>
      block([0.06, 4, 0.05], [-4.6 + i * 0.4, 0, 0.525], 0.2, 1)
    );

    const [{ lit }] = front(plainer(mergeGeometries([wall, ...lamps]), 0.1));
    expect(lit).toBeGreaterThan(0.14);
    expect(lit).toBeLessThan(0.3);
  });

  it("keeps narrow faces that would leave a gap", () => {
    // A wall of nothing but slats, each set back from the last.
    const slats = Array.from({ length: 50 }, (_, i) =>
      block([0.08, 3, 0.04], [i * 0.08, 0, i % 2 ? 0.02 : 0], 0.5)
    );

    const plain = plainer(mergeGeometries(slats), 0.1);
    expect(area(front(plain))).toBeGreaterThan(0.9 * 50 * 0.08 * 3);
  });

  it("is never left with nothing", () => {
    const pole = block([0.05, 3, 0.05], [0, 0, 0], 0.5);
    expect(triangles(plainer(pole, 0.3))).toBeGreaterThan(0);
  });
});
