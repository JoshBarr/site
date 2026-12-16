import {
  Box3,
  OrthographicCamera,
  PerspectiveCamera,
  Sphere,
  Vector3,
  WebGPUCoordinateSystem,
} from "three/webgpu";
import { expect, it } from "vitest";
import {
  type Contribution,
  queryCell,
} from "../../src/components/scene/world/query";

const cell = new Box3(new Vector3(-25, -5, -12), new Vector3(25, 5, -8));
const eye = new PerspectiveCamera(60, 1, 1, 100);

function part(id: string, x = 0, page = id): Contribution {
  const bounds = new Box3(
    new Vector3(x - 1, -1, -11),
    new Vector3(x + 1, 1, -9)
  );

  return { id, bounds, batch: "walls", page, resident: true };
}

it("separates a shared transfer page from each view's draw list", () => {
  const sun = new OrthographicCamera(-2, 2, 2, -2, 1, 100);
  sun.position.x = 20;
  sun.updateMatrixWorld();
  const mirror = eye.clone();
  mirror.coordinateSystem = WebGPUCoordinateSystem;
  mirror.fov = 140;
  mirror.updateProjectionMatrix();

  const results = [eye, sun, mirror].map((camera) => {
    const query = queryCell(cell, camera);
    query.visit(part("on screen", 0, "shared"));
    query.visit(part("offscreen caster", 20, "shared"));
    query.visit(part("neighbouring cell", 30));

    return query;
  });

  const [main, shadow, reflected] = results;
  expect([...main.selected.keys()]).toEqual(["on screen"]);
  expect([...shadow.selected.keys()]).toEqual(["offscreen caster"]);
  expect([...reflected.selected.keys()]).toEqual([
    "on screen",
    "offscreen caster",
  ]);

  for (const query of results) expect([...query.needed]).toEqual(["shared"]);
});

it("clips a spanning page at the cell boundary without modifying its bounds", () => {
  const box = cell.clone();
  box.min.x = 12;
  const query = queryCell(box, eye);
  query.visit({ ...part("spanning"), bounds: cell });
  expect(query.selected.size).toBe(0);
  expect(cell.min.x).toBe(-25);
});

it("preserves a tighter patch sphere when only its box crosses a frustum plane", () => {
  const query = queryCell(cell, eye);
  const bounds = new Sphere(new Vector3(7, 0, -10), 1);
  query.visit({ ...part("edge"), bounds });
  expect(query.loose.has("edge")).toBe(true);
  expect(query.selected.size).toBe(0);
  expect(query.needed.size).toBe(0);
});

it("keeps the parent until every visible sibling is resident and reports cold gaps", () => {
  const left = part("left", -1);
  const right = part("right", 1);
  const hidden = part("hidden", 20);
  right.resident = hidden.resident = false;

  const parent = {
    ...part("parent"),
    bounds: cell,
    children: [left, right, hidden],
  };

  const choose = () => {
    const query = queryCell(cell, eye);
    query.visit(parent);

    return query;
  };

  const loading = choose();
  expect([...loading.selected.keys()]).toEqual(["parent"]);
  expect(loading.fallback.get("parent")).toEqual(["right"]);
  expect(loading.held.get("left")).toBe("parent");
  expect(loading.needed).toEqual(new Set(["left", "right", "parent"]));
  expect(loading.uncovered.size).toBe(0);

  parent.resident = false;
  const cold = choose();
  expect([...cold.selected.keys()]).toEqual(["left"]);
  expect(cold.needed).toEqual(loading.needed);
  expect([...cold.uncovered]).toEqual(["right"]);
  expect(cold.fallback.size).toBe(0);

  right.resident = true;
  parent.resident = true;
  const ready = choose();
  expect([...ready.selected.keys()]).toEqual(["left", "right"]);
  expect([...ready.needed]).toEqual(["left", "right"]);
  expect(ready.replaced.has("parent")).toBe(true);
});
