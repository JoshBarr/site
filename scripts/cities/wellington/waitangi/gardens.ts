import { random } from "../../../../src/components/scene/random";
import { scatter } from "../../../../src/components/scene/vegetation/planting";
import { beds } from "./plan";

// The return channel and the rain gardens have low, dense planting.
export function planting() {
  let seed = 913;
  const next = () => random(seed++);

  const tufts = scatter(
    beds.map((outline, i) => ({
      outline,
      spacing: i < 5 ? 1.08 : 1.2,
      heightScale: i === 2 ? 1.55 : i < 5 ? 1 : 0.78,
    })),
    next
  );

  // The stepping stones to the tidal gravel bed run between two rows.
  for (let j = 0; j < 28; j++) {
    for (const side of [-1, 1])
      tufts.push([
        352.7 + j * 0.085 + side * (1.55 + next() * 0.62),
        560 + j * 0.64,
        0.92,
      ]);
    tufts.push([355 + j * 0.54, 573 + j * 0.17 + next() * 1.2, 0.8]);
  }

  for (let i = 0; i < 95; i++) {
    const z = 559 + next() * 18;
    tufts.push([347.4 + (z - 559) * 0.11 + next() * 3, z, 0.73]);
  }

  return tufts;
}
