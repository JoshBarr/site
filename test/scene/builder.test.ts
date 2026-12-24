import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { expect, it } from "vitest";
import { flatNormals } from "../../src/components/scene/models/builder";

it("has the normals three would work out, to the bit", () => {
  let seed = 7;

  const position = Float32Array.from({ length: 9 * 200 }, () => {
    seed = (seed * 16807) % 2147483647;

    return (seed / 2147483647 - 0.5) * 90;
  });

  // One with no area, which faces nowhere.
  position.fill(3, 0, 9);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.computeVertexNormals();

  expect(flatNormals(position)).toEqual(geometry.attributes.normal.array);
});
