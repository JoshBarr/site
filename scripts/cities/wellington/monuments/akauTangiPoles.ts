import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { curve, finished, type Joint, Spot } from "./forms";
import type { Monument } from "./types";

// Akau Tangi, Phil Dadson's wind sculpture of 2010 along Cobham Drive: eleven
// striped poles, two of them out in the water, each with a cone that swings
// round to the wind and lights up in it.
//
// Where they stand is from the council's list and its aerial photo of 2025,
// their heights and the cones' sizes from the Sculpture Trust, and the rest
// from the Trust's photos by day and at dusk. Which pole has which stripes is
// guessed past the first few, and so is which cones are lit: they answer the
// wind, so it's some of them at any time.
//
// They're drawn in an easy northerly. x is east and z is south.

const WHITE = 0xc2c2c2;
const RED = 0x5e5e5e;
const BLUE = 0x727272;
const BLACK = 0x3c3c3c;
const ALLOY = 0x9a9a9a;

/** From the site, which its drawn ground is this high over the sea at. */
const GROUND = 1.78 * 1.15;

interface Pole {
  /** East and south of the site, m. */
  x: number;
  z: number;
  /** The drawn ground there, over the sea. */
  ground: number;
  high: number;
  stripe: number;
  lit: boolean;
}

const pole = (
  x: number,
  z: number,
  ground: number,
  high: number,
  stripe: number,
  lit = false
): Pole => ({ x, z, ground, high, stripe, lit });

const POLES: readonly Pole[] = [
  pole(-1, -22, 2.42, 6.4, RED, true),
  pole(2, -18, 2.49, 6.7, BLUE),
  pole(7, -24, 0.93, 6.6, BLUE, true),
  pole(3, -26, 1.05, 6.8, RED),
  pole(7, -36, -0.6, 6.2, RED, true),
  pole(3, -21, 2.35, 6.2, BLACK),
  pole(7, -17, 2.47, 6.5, BLACK, true),
  pole(3, 7, 2.29, 6.4, BLUE),
  pole(-8, 21, 2.17, 6.1, RED, true),
  pole(7, 35, 2.21, 6.3, BLACK),
  pole(8, -22, 1.3, 6.2, BLUE),
];

const BANDS = 7;

function stand(
  b: ModelBuilder,
  { x, z, ground, high, stripe, lit }: Pole,
  i: number
) {
  const foot = ground - GROUND;
  const s = new Spot(b, { at: [x, foot, z] });
  const top = Math.max(high, high - ground);

  const thick = (t: number) => 0.16 - 0.055 * t;

  for (let band = 0; band < BANDS; band++) {
    const [t, next] = [band / BANDS, (band + 1) / BANDS];
    s.use(band % 2 === i % 2 ? stripe : WHITE).turned(
      [
        [band ? t * top : -1, thick(t)],
        [next * top, thick(next)],
      ],
      8,
      { caps: band === BANDS - 1 }
    );
  }

  // Its head, turned a little differently from the next one's. Here the cone
  // runs away along -z, from its mouth into the wind.
  const head = new Spot(b, {
    at: [x, foot + top, z],
    facing: ((i * 47) % 34) - 17,
  });

  const level = 0.72;
  head.use(ALLOY).wire(
    curve(
      [
        [0, -0.05, 0],
        [0, 0.16, 0.02],
        [0, 0.24, 0.3],
        [0, 0.4, 0.4],
        [0, level + 0.34, 0.4],
      ],
      9
    ),
    0.032,
    5
  );
  head.bar([-0.36, level, 0.4], [0.36, level, 0.4], 0.026, 5);

  const along = (steps: readonly [z: number, r: number][]) =>
    steps.map(([out, r]): Joint => [0, level, out, r]);

  // The collar is a tube, dark inside.
  head.limb(
    along([
      [0.3, 0.3],
      [-0.36, 0.25],
    ]),
    { sides: 12, side: [1, 0, 0], round: false, caps: false }
  );
  head.use(BLACK).limb(
    along([
      [0.22, 0.285],
      [0.2, 0.285],
    ]),
    { sides: 12, side: [1, 0, 0], round: false }
  );

  // The cone is slotted all along, and it's the light inside that shows.
  head.use(lit ? 0x9a9a9a : 0x808080, lit ? 0xb0b0b0 : 0).limb(
    along([
      [-0.34, 0.2],
      [-2.18, 0.042],
    ]),
    { sides: 8, side: [1, 0, 0], round: false }
  );
  head.use(stripe);

  for (let rib = 0; rib < 5; rib++) {
    const angle = ((rib + 0.25) / 5) * Math.PI * 2;
    const [c, d] = [Math.cos(angle), Math.sin(angle)];
    head.limb(
      [
        [c * 0.215, level + d * 0.215, -0.32, 0.055, 0.016],
        [c * 0.05, level + d * 0.05, -2.2, 0.022, 0.012],
      ],
      { sides: 4, side: [-d, c, 0], round: false }
    );
  }

  head.limb(
    along([
      [-2.12, 0.062],
      [-2.24, 0.05],
    ]),
    { sides: 8, side: [1, 0, 0], round: false }
  );
}

export const akauTangiPoles: Monument = {
  id: "akauTangiPoles",
  name: "Akau Tangi",
  site: [1750721, 5424688, 1.78],
  create() {
    const b = new ModelBuilder();
    POLES.forEach((each, i) => stand(b, each, i));

    return finished(b);
  },
};
