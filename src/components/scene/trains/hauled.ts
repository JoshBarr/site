import { RUBBER, STEEL, TRIM, TransitBuilder } from "../models/transit";
import { GAP } from "./run";

export const sides = [-1, 1];

/** Axle centres from each end, in metres. The viewer uses the same
 * positions for the wheel contact shadows as the running gear. */
export function hauledAxles(length: number, diesel: boolean) {
  const fromEnd = diesel ? [1.42, 3.12, 5.01] : [1.92, 4.42];

  return sides.map((s) => fromEnd.map((offset) => s * (length / 2 - offset)));
}

/** The axle boxes sit outboard of the narrow gauge wheelsets. */
export function runningGear(
  b: TransitBuilder,
  length: number,
  diesel: boolean
) {
  const close = b.level === "Close",
    low = b.level === "Low";

  const r = diesel ? 0.49 : 0.43;
  const frame = diesel ? 1.095 : 1.02;

  for (const axles of hauledAxles(length, diesel)) {
    const left = Math.min(...axles) - 0.43,
      right = Math.max(...axles) + 0.43;

    b.use(0x212121).box(
      [-0.8, r - 0.12, left],
      [0.8, diesel ? 1.15 : 0.94, right]
    );

    for (const s of sides) {
      const p = b.side(s * frame);

      if (!low) {
        b.use(TRIM).box(
          [s * 0.8, r + 0.01, left],
          [s * frame, r + 0.28, right]
        );
        b.use(0x454545).box(
          [s * 0.82, r + 0.27, left + 0.15],
          [s * (frame - 0.03), r + 0.39, right - 0.15]
        );
      }

      for (const z of axles) {
        if (low) {
          b.side(s * 0.61).disc(RUBBER, z, r, r, 0, 8);
          continue;
        }

        b.sides = close ? 16 : 8;
        b.use(RUBBER).cylinder(
          [s * 0.46, r, z],
          [s * 0.62, r, z],
          r / Math.cos(Math.PI / b.sides)
        );
        b.use(0x414141).box(
          [s * 0.88, r - 0.165, z - 0.23],
          [s * (frame + 0.024), r + 0.19, z + 0.23]
        );
        p.disc(0x202020, z, r, 0.155, 0.036, close ? 12 : 6);

        if (!close) continue;
        p.disc(0x626262, z, r, 0.11, 0.045, 10);
        p.disc(TRIM, z, r, 0.057, 0.052, 8);

        for (const dir of sides) {
          p.disc(RUBBER, z + dir * 0.313, r + 0.15, 0.069, 0.008, 8);
          p.rect(
            0x545454,
            z + dir * 0.26,
            r - 0.08,
            z + dir * 0.29,
            r + 0.11,
            0.011
          );
        }
      }

      if (!close) continue;

      // Spring packs and their upper and lower seats.
      for (let i = 1; i < axles.length; i++) {
        const mid = (axles[i - 1] + axles[i]) / 2;
        const x = s * (frame - 0.045);
        b.sides = 8;
        b.use(0x202020).cylinder([x, r - 0.06, mid], [x, r + 0.38, mid], 0.16);

        for (let j = 0; j < 6; j++) {
          const y = r - 0.06 + j * 0.08;
          p.rect(0x616161, mid - 0.156, y, mid + 0.156, y + 0.035, 0.121);
        }

        for (const y of [r - 0.105, r + 0.385])
          b.use(TRIM).box(
            [x - 0.19, y, mid - 0.25],
            [x + 0.19, y + 0.05, mid + 0.25]
          );
      }
    }
  }
}

export function coupler(b: TransitBuilder, z: number) {
  const dir = Math.sign(z);
  const tip = z + (dir * GAP) / 2;
  const close = b.level === "Close";
  // The jaw reaches the middle of the gap. Recess the shank and knuckle
  // so their end faces don't coincide with it.
  b.use(RUBBER).box(
    [-0.135, 0.55, z - dir * 0.17],
    [0.135, 0.75, close ? tip - dir * 0.18 : tip]
  );

  if (!close) return;
  const face = tip - dir * 0.063;
  b.use(TRIM).prism(
    [
      [-0.18, 0.543],
      [-0.13, 0.51],
      [0.112, 0.51],
      [0.16, 0.56],
      [0.16, 0.76],
      [0.108, 0.8],
      [-0.137, 0.8],
      [-0.18, 0.76],
    ],
    tip - dir * 0.214,
    face
  );
  b.use(0x494949).box([-0.185, 0.565, tip - dir * 0.14], [-0.04, 0.77, tip]);
  b.end(face).disc(RUBBER, 0.079, 0.66, 0.058, 0.003, 10);
  b.end(face).disc(STEEL, 0.079, 0.66, 0.032, 0.008, 8);
}
