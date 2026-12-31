import { expect, it } from "vitest";
import {
  Color,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
  type BufferGeometry,
} from "three/webgpu";
import {
  airportBus,
  BUS,
  createBusGeometry,
} from "../../src/components/scene/buses/model";
import { transitPreviews } from "../../src/components/scene/models/TransitPreview";
import { transitLOD } from "../../src/components/scene/models/transit";
import {
  createCarriageGeometry,
  createLocomotiveGeometry,
  createMatangiGeometry,
  PANTOGRAPH_RISE,
} from "../../src/components/scene/trains/models";
import {
  CARRIAGE,
  GAP,
  LOCOMOTIVE,
  MATANGI,
} from "../../src/components/scene/trains/run";

it("uses the scene cuts in the viewer and sheds geometry at each transition", () => {
  expect(transitPreviews.map((p) => p.name)).toEqual([
    "Matangi FP",
    "Matangi FT",
    "Metlink bus",
    "Airport Express bus",
    "Wairarapa SW carriage",
    "Wairarapa DFT locomotive",
  ]);

  for (const item of transitPreviews) {
    expect(item.thresholds).toBe(transitLOD.thresholds);
    expect(item.select).toBe(transitLOD.selectPixels);
    let last = Infinity;

    for (const { id, minPixels } of transitLOD.levels) {
      const px = (minPixels ?? 0) + 1;
      expect(transitLOD.selectExtent(item.length, item.length / px)).toBe(id);
      const draw = item.build(id, false, 0);
      expect(draw.triangles).toBeLessThan(last);
      expect(draw.triangles).toBeGreaterThan(0);
      last = draw.triangles;
      draw.dispose?.();
    }

    expect(last).toBeLessThan(50);
  }
});

function checkGeometry(g: BufferGeometry) {
  g.computeBoundingBox();
  const { position, normal, color, glow } = g.attributes;
  expect(position.count % 3).toBe(0);

  for (const a of [normal, color, glow]) {
    expect(a.count).toBe(position.count);
    expect(a.array.every(Number.isFinite)).toBe(true);
  }

  expect(color.array.every((v, i, a) => i % 3 === 0 || v === a[i - 1])).toBe(
    true
  );
  expect(glow.array.some((v) => v > 0)).toBe(true);

  return g.boundingBox!;
}

it("keeps only the power car in contact with the wire and both cabs facing +z", () => {
  for (const level of ["Close", "Medium"] as const)
    for (const fp of [true, false]) {
      const g = createMatangiGeometry(MATANGI, fp, level);
      const bounds = checkGeometry(g);
      const wire = MATANGI.height + PANTOGRAPH_RISE;

      if (fp) expect(bounds.max.y).toBeCloseTo(wire);
      else expect(bounds.max.y).toBeLessThan(wire - 0.8);
      expect(bounds.max.z).toBeGreaterThan(MATANGI.length / 2);
      expect(bounds.min.z).toBeCloseTo(-MATANGI.length / 2 - 0.4);
      expect(g.hasAttribute("uv")).toBe(level === "Close");
      g.dispose();
    }
});

it("picks out only the FT ramp doors on each side of a Matangi pair", () => {
  for (const level of ["Close", "Medium", "Low"] as const)
    for (const fp of [true, false]) {
      const g = createMatangiGeometry(MATANGI, fp, level);
      const mesh = new Mesh(g, new MeshBasicMaterial());

      for (const s of [-1, 1])
        for (const z of [-4.28, 4.4])
          for (const leaf of [-0.37, 0.37]) {
            const ray = new Raycaster(
              new Vector3(s * 2, 1.52, z + leaf),
              new Vector3(-s, 0, 0)
            );

            const [hit] = ray.intersectObject(mesh);

            const paint = new Color().fromBufferAttribute(
              g.attributes.color,
              hit.face!.a
            );

            expect(paint.getHex()).toBe(!fp && z > 0 ? 0xc8c8c8 : 0x494949);
          }

      mesh.material.dispose();
      g.dispose();
    }
});

it("keeps the DFT glazing in the cab and the SW ribbon between the doors", () => {
  for (const { id } of transitLOD.levels) {
    const dft = createLocomotiveGeometry(LOCOMOTIVE, id);
    const sw = createCarriageGeometry(CARRIAGE, id);
    const bounds = checkGeometry(dft);
    checkGeometry(sw);
    expect(bounds.max.y).toBeCloseTo(LOCOMOTIVE.height);

    if (id === "Close" || id === "Medium")
      expect(bounds.max.z - bounds.min.z).toBeCloseTo(LOCOMOTIVE.length + GAP);
    expect(dft.hasAttribute("uv")).toBe(id === "Close" || id === "Medium");
    expect(sw.hasAttribute("uv")).toBe(id === "Close");

    const { position, glow } = dft.attributes;

    for (let i = 0; i < position.count; i++)
      if (glow.getY(i)) expect(position.getZ(i)).toBeGreaterThan(5);

    const mesh = new Mesh(sw, new MeshBasicMaterial());

    for (const s of [-1, 1])
      for (const z of [-10, -8.4, -5.8, -3.5, -1.1, 1.1, 3.5, 5.8, 8.4, 10]) {
        const ray = new Raycaster(
          new Vector3(s * 2, 2.33, z),
          new Vector3(-s, 0, 0)
        );

        const [hit] = ray.intersectObject(mesh);
        expect(sw.attributes.glow.getY(hit.face!.a)).toBeGreaterThan(0);
      }

    mesh.material.dispose();
    dft.dispose();
    sw.dispose();
  }
});

it("places the Wairarapa contact shadows under the six DFT and four SW axles", () => {
  for (const [name, geometry, count] of [
    ["Wairarapa DFT locomotive", createLocomotiveGeometry(LOCOMOTIVE), 6],
    ["Wairarapa SW carriage", createCarriageGeometry(CARRIAGE), 4],
  ] as const) {
    const { axles, halfTrack } = transitPreviews.find(
      (item) => item.name === name
    )!.contacts!;

    expect(axles).toHaveLength(count);
    const mesh = new Mesh(geometry, new MeshBasicMaterial());

    for (const z of axles)
      for (const s of [-1, 1]) {
        const ray = new Raycaster(
          new Vector3(s * halfTrack, -0.2, z),
          new Vector3(0, 1, 0)
        );

        const [hit] = ray.intersectObject(mesh);
        expect(hit.point.y).toBeCloseTo(0);
      }

    mesh.material.dispose();
    geometry.dispose();
  }
});

it("leaves the bus glazing unobstructed and bends reflections across the windscreen", () => {
  for (const level of ["Close", "Medium"] as const)
    for (const ax of [false, true]) {
      const g = createBusGeometry(BUS, ax, level);
      const mesh = new Mesh(g, new MeshBasicMaterial());

      const pane = (origin: Vector3, direction: Vector3) => {
        const [hit] = new Raycaster(origin, direction).intersectObject(mesh);
        expect(g.attributes.glow.getY(hit.face!.a)).toBeGreaterThan(0);

        return hit.normal!;
      };

      for (const s of [-1, 1])
        for (const z of [0.88, 1.05, 1.6])
          pane(new Vector3(s * 2, 1.5, z), new Vector3(-s, 0, 0));

      const front = (x: number, y: number) =>
        pane(new Vector3(x, y, 7), new Vector3(0, 0, -1));

      expect(front(-0.8, 2).x).toBeLessThan(0);
      expect(front(0.67, 2).x).toBeGreaterThan(0);
      expect(front(-0.46, 2.5).y).toBeGreaterThan(front(-0.46, 1.55).y);
      mesh.material.dispose();
      g.dispose();
    }
});

it("uses AX for the airport wrap and keeps all six tyres visible below each skirt", () => {
  expect(airportBus("AX")).toBe(true);
  expect(airportBus("3")).toBe(false);

  for (const ax of [true, false])
    for (const { id } of transitLOD.levels) {
      const g = createBusGeometry(BUS, ax, id);
      const bounds = checkGeometry(g);
      const near = id === "Close" || id === "Medium";
      expect(g.hasAttribute("lamp")).toBe(near);

      if (near) {
        expect(bounds.max.y > BUS.height + 0.2).toBe(ax);
        const mesh = new Mesh(g, new MeshBasicMaterial());

        for (const s of [-1, 1])
          for (const z of [-3.8, -2.24, 3.52])
            for (const [dz, dy] of [
              [0, 0],
              [0.32, 0],
              [0.28, 0.28],
              [0, 0.4],
              [-0.4, 0],
            ]) {
              const ray = new Raycaster(
                new Vector3(s * 2, 0.48 + dy, z + dz),
                new Vector3(-s, 0, 0)
              );

              const [hit] = ray.intersectObject(mesh);
              // The hub sits inside the body. A skirt covering it is further out.
              expect(Math.abs(hit.point.x)).toBeLessThan(BUS.width / 2);
              expect(Math.abs(hit.point.x)).toBeGreaterThan(
                BUS.width / 2 - 0.04
              );
            }

        mesh.material.dispose();
      }

      g.dispose();
    }
});
