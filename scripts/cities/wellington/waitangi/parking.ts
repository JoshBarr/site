import { random } from "../../../../src/components/scene/random";
import { passengerModel } from "../../../../src/components/scene/traffic/vehicles";
import type { Ground } from "./plan";

// LINZ 2025 Wellington orthophotos BQ31_1000_2136 and 2137. First bay
// centre in park coordinates, row direction (radians clockwise from east),
// number of bays, spacing and estimated occupancy. Leave coach bays free.
const rows = [
  // Te Papa, from the quay towards Cable Street.
  [326, 539, 1.487, 36, 2.6, 0.32],
  [313, 571, 1.487, 16, 2.6, 0.78],
  [319, 570.5, 1.487, 16, 2.6, 0.28],
  [315, 623, 1.99, 6, 2.6, 0.53],
  [309.7, 620.6, 1.99, 6, 2.6, 0.47],
  [331.6, 634, 1.99, 5, 2.6, 0.35],
  [301, 644, 0.42, 10, 2.55, 0.43],
  [299, 550.5, -0.68, 8, 2.6, 0.72],
  // The smaller lot beside the harbour building.
  [506, 562.5, 0.132, 9, 2.55, 0.67],
  [504, 578, 0.132, 9, 2.55, 0.45],
  [513, 593, 0.132, 5, 2.55, 0.62],
  [487, 584, 2.04, 5, 2.6, 0.53],
] as const;

export const bays = rows.flatMap(([x, z, angle, count, spacing, occupancy]) =>
  Array.from({ length: count }, (_, i) => ({
    x: x + Math.cos(angle) * spacing * i,
    z: z + Math.sin(angle) * spacing * i,
    angle,
    spacing,
    occupancy,
  }))
);

// Keep the same cars in the same painted bays across camera moves and
// tile reloads. Sample the pavement at both axles to follow its slope.
export function parkedCars(ground: Ground) {
  return bays.flatMap(({ x, z, angle, occupancy }, i) => {
    const seed = 10500 + i * 4;

    if (random(seed) >= occupancy) return [];
    const heading = -angle + (random(seed + 1) < 0.5 ? Math.PI : 0);

    const dx = Math.sin(heading) * 1.3,
      dz = Math.cos(heading) * 1.3;

    const front = ground(x + dx, z + dz),
      back = ground(x - dx, z - dz);

    return [
      {
        x,
        z,
        heading,
        y: (front + back) / 2 + 0.065,
        grade: (front - back) / 2.6,
        model: passengerModel(random(seed + 2)),
        tone: 0.19 + random(seed + 3) * 0.75,
      },
    ];
  });
}
