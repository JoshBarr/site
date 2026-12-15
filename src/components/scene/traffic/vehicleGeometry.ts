import { vehicles, type Vehicle } from "./vehicles";
import { Coachwork, RUBBER, STEEL, TRIM, type Point } from "./coachwork";
import { carBody } from "./carBody";
import { truckBody } from "./truckBody";

function wheels(b: Coachwork, v: Vehicle, truck: boolean) {
  const { radius: r, axles, width } = v;
  const n = b.detail ? 12 : 8;
  const face = width / 2 - (truck ? 0.058 : 0.023);
  const rim = truck ? 0.545 : v.name === "Model 3" ? 0.708 : 0.631;
  const slots = truck || v.name === "Hilux" ? 6 : 5;
  const half = (Math.PI * 0.74) / slots;

  for (const z of axles)
    for (const s of [-1, 1]) {
      // Looking at either hub from outside, increasing angles go anticlockwise.
      const point = (x: number, d: number, a: number): Point => [
        s * (face + x),
        r + r * d * Math.cos(a),
        z + s * r * d * Math.sin(a),
      ];

      const ring = (x: number, d: number) =>
        Array.from({ length: n }, (_, i) => {
          // Rest the bottom edge of the tyre flat on the road.
          const p = point(x, d, ((i + 0.5) * Math.PI * 2) / n);

          if (d === 1 && Math.abs(i + 0.5 - n / 2) === 0.5) p[1] = 0;

          return p;
        });

      const inside = truck && z !== axles.at(-1) ? -0.52 : -0.208;
      b.solid(ring(inside, 1), ring(0, 1), RUBBER);
      b.cap(
        ring(0.005, rim),
        truck ? STEEL : v.name === "Model 3" ? 0.086 : 0.2
      );

      if (!b.detail) continue;

      // Only the dark gaps in the flat wheel face rotate. The low-sided
      // tyre stays still so its silhouette and contact patch never wobble.
      b.hub = [r, z];

      for (let i = 0; i < slots; i++) {
        const a = (i * 2 * Math.PI) / slots;
        b.triangle(
          TRIM,
          point(0.01, rim * 0.24, a),
          point(0.01, rim * 0.89, a - half),
          point(0.01, rim * 0.89, a + half)
        );
      }

      b.hub = undefined;
    }
}

export function vehicleGeometry(model: number, detail: boolean) {
  const v = vehicles[model];
  const b = new Coachwork(detail);
  const truck = !!v.tractor || v.name === "Box truck";

  if (truck) truckBody(b, v);
  else carBody(b, v);
  wheels(b, v, truck);

  return b.finish();
}
