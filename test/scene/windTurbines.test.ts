import { pixelAngle } from "../../src/components/scene/landmarks/common";
import { describe, expect, it } from "vitest";
import { InstancedBufferGeometry, Mesh, PerspectiveCamera } from "three/webgpu";
import {
  BLADE,
  createTurbineGeometry,
  NACELLE,
  TOWER,
} from "../../src/components/scene/landmarks/turbineGeometry";
import {
  E_44,
  SWT_2_3_82,
} from "../../src/components/scene/landmarks/turbineModels";
import {
  createTurbineObject,
  TurbineFarm,
} from "../../src/components/scene/landmarks/WindTurbines";

// Every wind turbine as one object: a model's tower, nacelle and blades in
// one geometry, a turbine an instance, and every model one indirect draw of
// one mesh.

const FARMS: TurbineFarm[] = [
  {
    model: SWT_2_3_82,
    positions: [
      [0, 10, 0],
      [300, 20, 0],
    ],
  },
  { model: E_44, positions: [[1000, 30, 500]] },
];

const meshes = (object: { children: unknown[] }) =>
  object.children.filter(
    (child): child is Mesh<InstancedBufferGeometry> =>
      child instanceof Mesh && child.layers.isEnabled(0)
  );

describe("wind turbines", () => {
  it("tags each part's vertices, the nacelle up on the tower, three blades alike", () => {
    const geometry = createTurbineGeometry(SWT_2_3_82);
    const part = geometry.getAttribute("part");
    const position = geometry.getAttribute("position");

    const ys = (code: number) =>
      Array.from({ length: part.count }, (_, i) => i)
        .filter((i) => part.getX(i) === code)
        .map((i) => position.getY(i));

    const top = SWT_2_3_82.hubHeight - SWT_2_3_82.hubAbove;
    expect(Math.max(...ys(TOWER))).toBeCloseTo(top, 5);
    expect(Math.min(...ys(NACELLE))).toBeGreaterThan(top - 2);

    const blades = [0, 1, 2].map((b) => ys(BLADE + b));
    expect(blades[0].length).toBeGreaterThan(0);
    expect(blades[1]).toEqual(blades[0]);
    expect(blades[2]).toEqual(blades[0]);

    const index = geometry.index!.array;
    expect(Math.max(...index)).toBe(part.count - 1);
  });

  it("draws every model from one mesh, a draw each from its turbines' instances", () => {
    const turbines = createTurbineObject(FARMS, true, createTurbineGeometry);
    const [mesh] = meshes(turbines.object);
    expect(meshes(turbines.object)).toHaveLength(1);
    expect(turbines.blades).toHaveLength(FARMS.length);
    expect(turbines.selectCasters).toBeDefined();

    const { indirect, indirectOffset } = mesh.geometry;
    const args = Array.from(indirect?.array ?? []);
    const offsets = Array.isArray(indirectOffset) ? indirectOffset : [];

    // [index count, instances, first index, base vertex, first instance].
    const draws = offsets.map((offset) =>
      args.slice(offset / 4, offset / 4 + 5)
    );

    const siemens = createTurbineGeometry(SWT_2_3_82).index!.count;
    const enercon = createTurbineGeometry(E_44).index!.count;
    expect(draws).toEqual([
      [siemens, 2, 0, 0, 0],
      [enercon, 1, siemens, 0, 2],
    ]);

    // The Enercon's indices count from its own first vertex.
    const vertices =
      createTurbineGeometry(SWT_2_3_82).getAttribute("position").count;

    expect(mesh.geometry.index!.array[siemens]).toBeGreaterThanOrEqual(
      vertices
    );

    const site = mesh.geometry.getAttribute("site");
    expect([site.getX(2), site.getY(2), site.getZ(2)]).toEqual([1000, 30, 500]);
    expect(turbines.poses.map(({ first }) => first)).toEqual([0, 2]);
    expect(turbines.poses[1].pose).toBe(turbines.poses[0].pose);
    turbines.dispose();
  });

  it("culls farms in the camera independently of the near shadow draw", () => {
    const turbines = createTurbineObject(FARMS, true, createTurbineGeometry);

    const [mesh] = meshes(turbines.object);
    const camera = new PerspectiveCamera(30, 1, 1, 3000);
    camera.position.set(300, 50, 300);
    const shadow = turbines.object.getObjectByName("near turbines")!;
    shadow.visible = true;
    turbines.selectView!(camera);
    expect(mesh.visible).toBe(true);
    expect(mesh.geometry.indirectOffset).toEqual([0]);
    const args = mesh.geometry.indirect!.array;
    expect(args[1]).toBe(1);
    expect(args[4]).toBe(1);

    camera.rotation.y = Math.PI;
    turbines.selectView!(camera);
    expect(mesh.visible).toBe(false);
    expect(shadow.parent).toBe(turbines.object);
    expect(shadow.visible).toBe(true);

    camera.rotation.y = 0;
    turbines.selectView!(camera);
    expect(mesh.visible).toBe(true);
    turbines.dispose();
  });

  it("draws a mesh a model where it can't draw indirect", () => {
    const turbines = createTurbineObject(FARMS, false, createTurbineGeometry);

    expect(
      meshes(turbines.object).map((mesh) => mesh.geometry.instanceCount)
    ).toEqual([2, 1]);
    expect(turbines.poses.map(({ first }) => first)).toEqual([0, 0]);
    turbines.dispose();
  });

  it.each([true, false])(
    "selects distant and close rotor geometry with indirect=%s",
    (multi) => {
      const turbines = createTurbineObject(
        [{ model: E_44, positions: [[0, 0, 0]] }],
        multi,
        createTurbineGeometry
      );

      const [mesh] = meshes(turbines.object);
      const camera = new PerspectiveCamera(35, 1, 1, 20000);
      const initial = pixelAngle.value;

      const countAt = (z: number) => {
        camera.position.set(0, 50, z);
        turbines.selectView(camera);
        expect(mesh.visible).toBe(true);

        return (
          mesh.geometry.indirect?.array[0] ?? mesh.geometry.drawRange.count
        );
      };

      try {
        pixelAngle.value = 0.001;
        expect(countAt(5000)).toBe(
          createTurbineGeometry(E_44, false, true).index!.count
        );
        expect(countAt(180)).toBe(createTurbineGeometry(E_44).index!.count);
      } finally {
        pixelAngle.value = initial;
        turbines.dispose();
      }
    }
  );
});
