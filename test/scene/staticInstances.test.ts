import { BufferGeometry, Matrix4, MeshBasicNodeMaterial } from "three/webgpu";
import { expect, it } from "vitest";
import { StaticInstances } from "../../src/components/scene/models/lod";

it("packs visible poses and uploads only the changed span", () => {
  const batch = new StaticInstances(
    new BufferGeometry(),
    new MeshBasicNodeMaterial(),
    3
  );

  const [a, b, c] = [1, 2, 3].map((x) =>
    new Matrix4().makeTranslation(x, 0, 0)
  );

  const draw = (...poses: Matrix4[]) => {
    batch.instanceMatrix.clearUpdateRanges();

    for (const pose of poses) batch.append(pose);
    batch.finish();
    expect(batch.visible).toBe(poses.length > 0);
    expect(batch.count).toBe(poses.length);
    poses.forEach((pose, i) => {
      const actual = new Matrix4();
      batch.getMatrixAt(i, actual);
      expect(actual).toEqual(pose);
    });

    return batch.instanceMatrix.updateRanges;
  };

  expect(draw(a, b, c)).toEqual([{ start: 0, count: 48 }]);
  expect(draw(a, b, c)).toEqual([]);
  expect(draw(a, c)).toEqual([{ start: 16, count: 16 }]);
  expect(draw(a)).toEqual([]);
  expect(draw()).toEqual([]);
  expect(draw(c, b)).toEqual([{ start: 0, count: 32 }]);
  batch.dispose();
  batch.material.dispose();
  batch.geometry.dispose();
});
