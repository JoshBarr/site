import { random } from "../landmarks/common";
import { nztmToWorld, type TerrainManifest } from "../terrain/manifest";
import pastures from "./pastures.json";

// Each animal has a little grazing circuit. Separate the centres enough
// that even two neighbours walking towards each other won't overlap.
const RADIUS = 1.15;

function flock(seed: number, count: number, radius: number) {
  const next = () => random(seed++);

  const sheep: {
    x: number;
    z: number;
    phase: number;
    speed: number;
    size: number;
  }[] = [];

  for (let i = 0; i < 2000 && sheep.length < count; i++) {
    const angle = next() * Math.PI * 2;
    const r = radius * Math.sqrt(next());
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    if (sheep.some((a) => (a.x - x) ** 2 + (a.z - z) ** 2 < 4 ** 2)) continue;
    sheep.push({
      x,
      z,
      phase: next() * Math.PI * 2,
      speed: (next() < 0.5 ? -1 : 1) * (0.07 + next() * 0.06),
      size: 0.87 + 0.22 * next(),
    });
  }

  return sheep;
}

// NZTM centres and mob sizes from scripts/details/build_sheep.py.
export function flocks(manifest: TerrainManifest) {
  return Object.entries(pastures).flatMap(([farm, groups]) =>
    groups.map(([e, n, count]) => {
      const [x, z] = nztmToWorld(manifest, e, n);

      return {
        x,
        z,
        sheep: flock(e * 31 + n, count, farm === "Long Gully" ? 14 : 21),
      };
    })
  );
}

// Four bouts of walking per circuit. The derivative of the heading
// goes to zero at each grazing stop. Absolute time also works on seek.
export function gait(time: number, phase: number, speed: number) {
  const t = time * speed + phase;
  const step = 4 * t;
  const angle = t - 0.25 * Math.sin(step);
  const moving = (1 - Math.cos(step)) * 0.5;

  return {
    x: RADIUS * Math.cos(angle),
    z: RADIUS * Math.sin(angle),
    yaw: -angle - (Math.sign(speed) * Math.PI) / 2,
    stride: moving * Math.sin(20 * angle),
    dip: 1.04 - 0.92 * moving + 0.055 * Math.sin(2 * time + phase),
  };
}
