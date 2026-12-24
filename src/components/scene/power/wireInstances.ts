import { InstancedBufferAttribute } from "three/webgpu";
import type { Point } from "../assets/modelPack";
import { intoCells } from "./cells";
import { WIRE_STRIDE } from "./grid";
import { createRibbonGeometry } from "./ribbon";

export interface WireCell {
  centre: Point;
  radius: number;
  first: number;
  count: number;
  gauge: number;
}

export function wireInstances(wires: Float32Array, railway: boolean) {
  const count = wires.length / WIRE_STRIDE;

  const wire = (i: number) =>
    wires.subarray(i * WIRE_STRIDE, (i + 1) * WIRE_STRIDE);

  const sorted = intoCells(
    Array.from({ length: count }, (_, i) => {
      const [x0, y0, z0, x1, y1, z1, sag] = wire(i);

      // Round its chord, and its sag below that.
      return {
        x: (x0 + x1) / 2,
        y: (y0 + y1) / 2,
        z: (z0 + z1) / 2,
        radius: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + sag,
      };
    }),
    railway ? 512 : undefined
  );

  const { order } = sorted;
  const from = new Float32Array(count * 3);
  const to = new Float32Array(count * 3);
  const hang = new Float32Array(count * 2);
  const carries = new Float32Array(count * 3);

  order.forEach((which, i) => {
    const one = wire(which);

    from.set(one.subarray(0, 3), i * 3);
    to.set(one.subarray(3, 6), i * 3);
    hang.set(one.subarray(6, 8), i * 2);

    carries.set([1, 1, 0], i * 3);
  });
  const geometry = createRibbonGeometry(railway ? 1 : 12);
  geometry.setAttribute("start", new InstancedBufferAttribute(from, 3));
  geometry.setAttribute("end", new InstancedBufferAttribute(to, 3));
  geometry.setAttribute("hang", new InstancedBufferAttribute(hang, 2));
  geometry.setAttribute("carries", new InstancedBufferAttribute(carries, 3));

  const cells: WireCell[] = sorted.cells.map(({ centre, ...cell }) => {
    let gauge = 0;

    for (let i = cell.first; i < cell.first + cell.count; i++)
      gauge = Math.max(gauge, hang[i * 2 + 1]);

    return { ...cell, centre: centre.toArray(), gauge };
  });

  return { geometry, cells };
}
